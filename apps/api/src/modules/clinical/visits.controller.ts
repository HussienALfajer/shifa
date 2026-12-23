// The visit routes of slice A-07-02 (spec A-07 criteria 1–5, 7, 28–32; the screen contract's
// «الزيارة» rows): reading with `clinical.notes.view`, opening and the note with
// `clinical.notes.write`. The services decide the branch, "my patients only" and whose visit it is.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  clinicalNoteSave,
  clinicalVisitByAppointment,
  clinicalVisitGet,
  clinicalVisitOpen,
  type RequestBody,
  type RequestParams,
  type SaveNoteResult,
  type Visit,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { NoteService } from './note.service.ts';
import type { ClinicalWho } from './visit-access.ts';
import { VisitsService } from './visits.service.ts';

@Controller('clinical/visits')
export class VisitsController {
  constructor(
    @Inject(VisitsService) private readonly visits: VisitsService,
    @Inject(NoteService) private readonly notes: NoteService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalVisitOpen)
  @HttpCode(200)
  @Post()
  open(
    @Body() body: RequestBody<typeof clinicalVisitOpen>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Visit> {
    return this.visits.open(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalVisitByAppointment)
  @Get('by-appointment/:appointmentId')
  byAppointment(
    @Param() params: RequestParams<typeof clinicalVisitByAppointment>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Visit> {
    const who = this.#who(scope, principal);
    return this.visits.byAppointment(who, params.appointmentId, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalVisitGet)
  @Get(':id')
  get(
    @Param() params: RequestParams<typeof clinicalVisitGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Visit> {
    return this.visits.get(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalNoteSave)
  @Put(':id/note')
  saveNote(
    @Param() params: RequestParams<typeof clinicalNoteSave>,
    @Body() body: RequestBody<typeof clinicalNoteSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<SaveNoteResult> {
    return this.notes.save(this.#who(scope, principal), params.id, body, request.requestId);
  }

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }
}
