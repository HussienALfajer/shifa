// «هوية العيادة والطباعة» (spec A-08 criteria 28, 29, 35, 51; slice A-08-02; the screen contract's
// rows), for `clinic.settings.manage`. The page is saved whole over the version it was read at; a
// save over an older one answers the page as it is, who saved it and which fields changed since. A
// layout that changes is a new version, never an edit: an issued document names its own.
// The audit rows name the version and the fields, never their words; they are also what tells a stale
// page its changed fields.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  PRINT_RULES,
  type PrintSettings,
  type SavePrintSettingsRequest,
  type ValidationIssue,
} from '@shifa/contracts';
import { auditEvent, branchBranding, clinicBranding, printLayout, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { type FileBytes, StoredFiles } from '../files/index.ts';
import {
  brandingRow,
  changedFields,
  fieldsOf,
  LAYOUT_KINDS,
  layoutRow,
  lockPrintSettings,
  printSettings,
} from './settings-store.ts';

const EVENT = 'clinic.print_settings_changed';

/** Fields an audit row names at most: its data has a limit, and a clinic may have many branches. */
const FIELDS_IN_ROW = 10;
const inRows = (fields: readonly string[]) =>
  Array.from({ length: Math.max(1, Math.ceil(fields.length / FIELDS_IN_ROW)) }, (_, i) =>
    fields.slice(i * FIELDS_IN_ROW, (i + 1) * FIELDS_IN_ROW),
  );

/** 400 with every band out of its limits. */
function assertBands({ layouts }: SavePrintSettingsRequest): void {
  const issues: ValidationIssue[] = [];
  for (const kind of LAYOUT_KINDS) {
    const { topMm, bottomMm } = layouts[kind];
    const path = `body.layouts.${kind}`;
    if (topMm < PRINT_RULES.topMin || topMm > PRINT_RULES.topMax) {
      issues.push({ path: `${path}.topMm`, code: 'custom', reason: 'top_range' });
    }
    if (bottomMm < PRINT_RULES.bottomMin || bottomMm > PRINT_RULES.bottomMax) {
      issues.push({ path: `${path}.bottomMm`, code: 'custom', reason: 'bottom_range' });
    }
  }
  if (issues.length > 0) throw new RequestValidationError(issues);
}

@Injectable()
export class PrintSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {}

  read(scope: RequestScope): Promise<PrintSettings> {
    return this.tenants.run(scope, (tx) => printSettings(tx, scope.tenantId, this.files));
  }

  save(
    scope: RequestScope,
    body: SavePrintSettingsRequest,
    requestId: string,
  ): Promise<PrintSettings> {
    assertBands(body);
    const { tenantId, userId } = scope;
    return this.tenants.run(scope, async (tx) => {
      await lockPrintSettings(tx, tenantId);
      const now = await printSettings(tx, tenantId, this.files);
      if (now.version !== body.expectVersion) throw await this.#stale(tx, now, body.expectVersion);
      this.#assertBranches(now, body);
      const { logo, ...texts } = body.branding;
      const fields = changedFields(
        fieldsOf(now),
        fieldsOf({
          ...body,
          branding: { ...texts, logo: logo && { ...logo, width: 1, height: 1 } },
        }),
      );
      if (fields.length === 0 && now.version > 0) return now;
      if (logo && logo.fileId !== now.branding.logo?.fileId) {
        const taken = await this.files.take(tx, scope, logo.fileId, { purpose: 'logo' });
        if (!taken) throw new ApiError(404, 'file_not_found');
      }
      const at = this.clock.now();
      const version = now.version + 1;
      const set = {
        ...texts,
        logoFileId: logo?.fileId ?? null,
        version,
        updatedBy: userId,
        updatedAt: at,
      };
      await tx
        .insert(clinicBranding)
        .values({ tenantId, ...set })
        .onConflictDoUpdate({ target: clinicBranding.tenantId, set });
      for (const { id: branchId, secondLine, footer } of body.branches) {
        if (!fields.some((f) => f.startsWith(`branches.${branchId}.`))) continue;
        await tx
          .insert(branchBranding)
          .values({ tenantId, branchId, secondLine, footer })
          .onConflictDoUpdate({
            target: [branchBranding.tenantId, branchBranding.branchId],
            set: { secondLine, footer },
          });
      }
      await this.#layouts(tx, scope, body, fields, at);
      const row = {
        tenantId,
        actorId: userId,
        targetId: tenantId,
        event: EVENT,
        requestId,
      } as const;
      await tx
        .insert(auditEvent)
        .values(inRows(fields).map((some) => ({ ...row, data: { version, fields: some } })));
      return printSettings(tx, tenantId, this.files);
    });
  }

  /** The saved logo's picture. */
  async logo(scope: RequestScope): Promise<FileBytes> {
    const row = await this.tenants.run(scope, brandingRow);
    if (!row?.logoFileId) throw new NotFoundException();
    return this.files.printed(scope, row.logoFileId, 'logo', { clean: false });
  }

  #assertBranches({ branches }: PrintSettings, body: SavePrintSettingsRequest): void {
    const known = new Set(branches.map((b) => b.id));
    const issues = body.branches.flatMap(({ id }, i): ValidationIssue[] =>
      known.has(id)
        ? []
        : [{ path: `body.branches.${String(i)}.id`, code: 'custom', reason: 'unknown_branch' }],
    );
    if (issues.length > 0) throw new RequestValidationError(issues);
  }

  /** A new version of each layout that changed, or that has none yet. */
  async #layouts(
    tx: Tx,
    { tenantId, userId }: RequestScope,
    { layouts }: SavePrintSettingsRequest,
    fields: readonly string[],
    at: Date,
  ): Promise<void> {
    for (const kind of LAYOUT_KINDS) {
      const last = await layoutRow(tx, kind);
      if (last && !fields.some((f) => f.startsWith(`layouts.${kind}.`))) continue;
      const { text: textSize, ...layout } = layouts[kind];
      await tx.insert(printLayout).values({
        ...layout,
        tenantId,
        kind,
        version: (last?.version ?? 0) + 1,
        textSize,
        createdBy: userId,
        createdAt: at,
      });
    }
  }

  /** 409 `stale`: the page now, who saved it last, and the fields every save since has changed. */
  async #stale(tx: Tx, now: PrintSettings, expected: number): Promise<ApiError> {
    const row = await brandingRow(tx);
    if (!row) return new ApiError(409, 'stale');
    const saves = await tx
      .select({ data: auditEvent.data })
      .from(auditEvent)
      .where(
        and(
          eq(auditEvent.event, EVENT),
          sql`(${auditEvent.data} ->> 'version')::int > ${expected}`,
        ),
      );
    const fields = saves.flatMap(({ data }) => (data as { fields?: string[] }).fields ?? []);
    const names = await namesByUser(tx, [row.updatedBy]);
    const error = ApiError.stale({
      updatedAt: row.updatedAt.toISOString(),
      updatedByName: names.get(row.updatedBy) ?? null,
    });
    error.figures = { printSettings: now, changedFields: [...new Set(fields)].sort() };
    return error;
  }
}
