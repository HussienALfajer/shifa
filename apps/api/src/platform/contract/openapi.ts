// Builds the OpenAPI 3.1 document from the routes Nest registered and their contracts. Named Zod
// schemas become components/schemas (Zod 4 z.toJSONSchema, draft 2020-12, which OpenAPI 3.1
// uses); operations reference them by $ref. Each operation carries its access note: x-public,
// x-signed-in (with x-before-mfa when reachable before the second factor), x-platform-admin or
// x-permission. No @nestjs/swagger and no documentation route.
import type { INestApplication } from '@nestjs/common';
import {
  BACKGROUND_HEADER,
  BINARY_BODY,
  type Contract,
  defineContract,
  ErrorEnvelope,
  STATUS_ERRORS,
  schemaId,
} from '@shifa/contracts';
import type { z } from 'zod';
import { contractComponents, REF_PREFIX, stableJson } from './components.ts';
import { ContractCheck } from './contract-check.ts';
import { pathParameters, type RouteHandler } from './routes.ts';

type Json = Record<string, unknown>;

export interface OpenApiOperation {
  operationId: string;
  summary?: string;
  parameters?: Json[];
  requestBody?: Json;
  responses: Record<string, Json>;
  'x-public'?: true;
  'x-signed-in'?: true;
  'x-platform-admin'?: true;
  'x-patient'?: true;
  'x-before-mfa'?: true;
  'x-permission'?: string;
}

export type OpenApiPathItem = Partial<
  Record<'get' | 'put' | 'post' | 'delete' | 'patch', OpenApiOperation>
>;

export interface OpenApiDocument {
  openapi: '3.1.0';
  info: { title: string; version: string };
  paths: Record<string, OpenApiPathItem>;
  components: { schemas: Record<string, Json> };
}

const JSON_CONTENT = 'application/json';
const SUCCESS_TEXT: Readonly<Record<number, string>> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No content',
  304: 'Not modified',
};

const ref = (schema: z.ZodType): Json => {
  const id = schemaId(schema);
  if (id === undefined)
    throw new Error('contract schema without an id (the start-up check missed it)');
  return { $ref: `${REF_PREFIX}${id}` };
};

/** x-public, x-signed-in, x-platform-admin, x-patient or x-permission: the route's one access annotation. */
function accessNote(route: RouteHandler): Partial<OpenApiOperation> {
  if (route.public) return { 'x-public': true };
  if (route.signedIn) {
    return route.beforeMfa
      ? { 'x-signed-in': true, 'x-before-mfa': true }
      : { 'x-signed-in': true };
  }
  if (route.platformAdmin) return { 'x-platform-admin': true };
  if (route.patientOnly) return { 'x-patient': true };
  return { 'x-permission': route.permission ?? '' };
}

const toOpenApiPath = (path: string) => path.replaceAll(/:([A-Za-z0-9_]+)/g, '{$1}');

function parameters(contract: Contract, components: Record<string, Json>): Json[] {
  const out: Json[] = [];
  const add = (where: 'path' | 'query', schema: z.ZodType | undefined, order?: string[]) => {
    if (!schema) return;
    const component = components[schemaId(schema) ?? ''] ?? {};
    const properties = (component['properties'] ?? {}) as Record<string, Json>;
    const required = new Set((component['required'] ?? []) as string[]);
    const names = order ?? Object.keys(properties).sort();
    for (const name of names) {
      out.push({
        in: where,
        name,
        required: where === 'path' || required.has(name),
        schema: properties[name] ?? {},
      });
    }
  };
  add('path', contract.request?.params, pathParameters(contract.path));
  add('query', contract.request?.query);
  if (contract.background) {
    out.push({
      in: 'header',
      name: BACKGROUND_HEADER,
      required: false,
      schema: { type: 'string' },
    });
  }
  return out;
}

const BYTES: Json = { type: 'string', format: 'binary' };

function response(
  status: number,
  schema: z.ZodType | null,
  produces: readonly string[] = [],
): Json {
  const description = SUCCESS_TEXT[status] ?? STATUS_ERRORS[status]?.message ?? 'Response';
  if (schema) return { description, content: { [JSON_CONTENT]: { schema: ref(schema) } } };
  if (produces.length === 0) return { description };
  return {
    description,
    content: Object.fromEntries(produces.map((type) => [type, { schema: BYTES }])),
  };
}

function requestBody({ request }: Contract): Partial<OpenApiOperation> {
  if (request?.binary) {
    const type = request.binary.mediaType ?? BINARY_BODY;
    return { requestBody: { required: true, content: { [type]: { schema: BYTES } } } };
  }
  if (!request?.body) return {};
  return {
    requestBody: { required: true, content: { [JSON_CONTENT]: { schema: ref(request.body) } } },
  };
}

function operation(
  route: RouteHandler,
  contract: Contract,
  components: Record<string, Json>,
): OpenApiOperation {
  const responses: Record<string, Json> = {};
  for (const [status, schema] of Object.entries(contract.responses)) {
    const success = Number(status) < 300;
    responses[status] = response(Number(status), schema, success ? contract.produces : []);
  }
  const fallback = (status: number) => {
    responses[String(status)] ??= response(status, ErrorEnvelope);
  };
  const { params: path, query, body, binary } = contract.request ?? {};
  if (path || query || body || binary) fallback(400);
  if (!route.public) {
    fallback(401);
    // A @BeforeMfa route checks neither a permission nor the second factor: it never answers
    // 403. Every other authenticated route can (permission, super admin or the MFA gate).
    if (!route.beforeMfa) fallback(403);
  }
  const params = parameters(contract, components);
  return {
    operationId: contract.operationId,
    ...(contract.summary ? { summary: contract.summary } : {}),
    ...(params.length > 0 ? { parameters: params } : {}),
    ...requestBody(contract),
    responses,
    ...accessNote(route),
  };
}

/** Ids reachable by $ref from `roots`, following refs inside components. */
function reachable(roots: unknown, components: Record<string, Json>): Set<string> {
  const seen = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        if (key === '$ref' && typeof value === 'string' && value.startsWith(REF_PREFIX)) {
          const id = value.slice(REF_PREFIX.length);
          if (!seen.has(id)) {
            seen.add(id);
            visit(components[id]);
          }
        } else {
          visit(value);
        }
      }
    }
  };
  visit(roots);
  return seen;
}

/** Every `$ref` that does not point at a component (should never happen; checked anyway). */
function unresolved(node: unknown, components: Record<string, Json>, found: string[] = []) {
  if (Array.isArray(node)) {
    for (const item of node) unresolved(item, components, found);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key !== '$ref') unresolved(value, components, found);
      else if (typeof value !== 'string' || !(value.slice(REF_PREFIX.length) in components)) {
        found.push(String(value));
      }
    }
  }
  return found;
}

/** The document for every route of `app` (after init: the start-up check has passed). */
export function buildOpenApiDocument(app: INestApplication): OpenApiDocument {
  const routes = app.get(ContractCheck).routes();
  const contracts = routes.flatMap((r) => (r.contract ? [r.contract] : []));
  // ErrorEnvelope backs the 400/401/403 responses added to every operation that needs them.
  const envelope = defineContract({
    operationId: 'errorEnvelope',
    method: 'GET',
    path: '/',
    responses: { 400: ErrorEnvelope },
  });
  const components = contractComponents([...contracts, envelope]);
  const paths: Record<string, OpenApiPathItem> = {};
  for (const route of routes) {
    const contract = route.contract;
    if (!contract) continue;
    const path = toOpenApiPath(contract.path);
    const method = contract.method.toLowerCase() as keyof OpenApiPathItem;
    paths[path] = { ...paths[path], [method]: operation(route, contract, components) };
  }
  const used = reachable(paths, components);
  const schemas = Object.fromEntries(Object.entries(components).filter(([id]) => used.has(id)));
  const broken = unresolved({ paths, schemas }, schemas);
  if (broken.length > 0) throw new Error(`unresolved $ref: ${broken.join(', ')}`);
  return {
    openapi: '3.1.0',
    info: { title: 'Shifa API', version: '0.0.0' },
    paths,
    components: { schemas },
  };
}

/** Stable text: keys sorted at every level, two-space indent, LF, trailing newline. */
export function serializeDocument(document: OpenApiDocument): string {
  return `${JSON.stringify(JSON.parse(stableJson(document)), null, 2)}\n`;
}
