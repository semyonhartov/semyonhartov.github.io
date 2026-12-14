import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'
import { supabase } from './supabase'

export class ApiError extends Error {
  constructor(message: string, public code?: string, public requestId?: string) { super(message) }
}

function client() {
  if (!supabase) throw new ApiError('Supabase не настроен: задайте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY и пересоберите сайт.', 'not_configured')
  return supabase
}

/**
 * Invokes an Edge Function and surfaces the server's JSON error body. supabase-js only reports
 * "Edge Function returned a non-2xx status code" for HTTP errors, hiding the real reason.
 */
export async function invokeFn<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await client().functions.invoke(name, { body: body as Record<string, unknown> })
  if (!error) {
    if (data && typeof data === 'object' && 'error' in data) throw new ApiError(String((data as any).error))
    return data as T
  }
  if (error instanceof FunctionsHttpError) {
    let payload: any = null
    try { payload = await error.context.json() } catch { /* body is not JSON */ }
    const status = (error.context as Response).status
    console.error(`[edge:${name}] HTTP ${status}`, payload)
    if (payload?.error) {
      const diag = payload.diagnostic ? ` — ${payload.diagnostic}` : ''
      throw new ApiError(`${payload.error}${diag}${payload.request_id ? ` (код ${payload.request_id})` : ''}`, payload.code, payload.request_id)
    }
    const hint = status === 404 ? 'Функция не найдена — задеплойте её в Supabase.' : status === 401 ? 'Требуется вход (401).' : `Сервер вернул ${status}.`
    throw new ApiError(`Функция «${name}»: ${hint}`, 'http_' + status)
  }
  if (error instanceof FunctionsFetchError) {
    console.error(`[edge:${name}] network/CORS`, error)
    throw new ApiError(`Не удалось связаться с функцией «${name}». Проверьте интернет, что функция задеплоена и что CORS разрешает x-client-info.`, 'fetch')
  }
  if (error instanceof FunctionsRelayError) {
    console.error(`[edge:${name}] relay`, error)
    throw new ApiError(`Supabase не смог запустить функцию «${name}». Посмотрите Logs в Dashboard.`, 'relay')
  }
  throw new ApiError(error.message)
}

/** RPC call that throws a readable ApiError instead of returning { error }. */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(fn, args)
  if (error) {
    console.error(`[rpc:${fn}]`, error)
    throw new ApiError(error.message, error.code)
  }
  return data as T
}

export function errorMessage(e: unknown, fallback = 'Что-то пошло не так') {
  return e instanceof Error ? e.message : fallback
}
