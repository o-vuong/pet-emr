import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'
import { publicError, refuseEarly, secureHeaders } from './server/guard'

const guard = createMiddleware().server(async ({ next, request }) => {
  const refused = await refuseEarly(request)
  if (refused) return refused
  const result = await next()
  secureHeaders(result.response.headers)
  return result
})

const cleanErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next()
  } catch (err) {
    throw publicError(err)
  }
})

// Defining a start instance turns off the framework's built-in CSRF check, so it has to be listed here.
const csrf = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn' })

export const startInstance = createStart(() => ({ requestMiddleware: [guard, csrf], functionMiddleware: [cleanErrors] }))
