export class ServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type CreateProjectInput = { name: string; description: string | null; framework: string | null; platforms: string[] };

export function bearerToken(request: Request) {
  const value = request.headers.get('authorization');
  const match = value?.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new ServiceError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  return match[1];
}

export function parseCreateProject(body: unknown): CreateProjectInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ServiceError(400, 'INVALID_BODY', 'Provide a project object.');
  const input = body as Record<string, unknown>;
  const allowed = new Set(['name', 'description', 'framework', 'platforms']);
  if (Object.keys(input).some((key) => !allowed.has(key))) throw new ServiceError(400, 'UNKNOWN_FIELD', 'The request contains unsupported project fields.');
  if (typeof input.name !== 'string' || input.name.trim().length < 1 || input.name.trim().length > 120) throw new ServiceError(400, 'INVALID_NAME', 'Project name must contain 1 to 120 characters.');
  const description = input.description === undefined || input.description === null ? null : input.description;
  const framework = input.framework === undefined || input.framework === null ? null : input.framework;
  const platforms = input.platforms === undefined ? [] : input.platforms;
  if (description !== null && (typeof description !== 'string' || description.length > 2000)) throw new ServiceError(400, 'INVALID_DESCRIPTION', 'Description must be at most 2000 characters.');
  if (framework !== null && (typeof framework !== 'string' || framework.length > 80)) throw new ServiceError(400, 'INVALID_FRAMEWORK', 'Framework must be at most 80 characters.');
  if (!Array.isArray(platforms) || platforms.length > 12 || !platforms.every((platform) => typeof platform === 'string' && platform.length <= 32)) throw new ServiceError(400, 'INVALID_PLATFORMS', 'Platforms must be a list of at most 12 short strings.');
  return { name: input.name.trim(), description, framework, platforms: [...new Set(platforms as string[])] };
}
