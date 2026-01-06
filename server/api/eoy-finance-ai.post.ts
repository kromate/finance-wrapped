/**
 * EOY Finance AI API Proxy
 * 
 * This endpoint proxies AI requests to the Gemini API, keeping the API key secure on the server.
 * The frontend sends the prompt and this endpoint adds the API key before forwarding.
 */

import { defineEventHandler, readBody, createError, getQuery } from 'h3'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const query = getQuery(event)
  
  // Get API key from environment (server-side only, not exposed to frontend)
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY 
  
  if (!apiKey) {
    throw createError({
      statusCode: 500,
      message: 'AI API key not configured on server. Please set VITE_GEMINI_API_KEY environment variable.'
    })
  }

  // Get model from query params, body, or use default
  const model = (query.model as string) || body.model || 'gemini-3-flash-preview'
  
  // Determine the API endpoint based on what's being requested
  const action = (query.action as string) || 'generateContent'
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}?key=${apiKey}`

  try {
    // Forward the body as-is to maintain compatibility with AI SDK format
    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body)
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('[EOY Finance AI Proxy] Gemini API error:', response.status, errorText)
      throw createError({
        statusCode: response.status,
        message: `Gemini API error: ${errorText}`
      })
    }

    const data = await response.json()
    
    return data
  } catch (error) {
    console.error('[EOY Finance AI Proxy] Error:', error)
    
    if ((error as any).statusCode) {
      throw error
    }
    
    throw createError({
      statusCode: 500,
      message: error instanceof Error ? error.message : 'Unknown error calling AI API'
    })
  }
})
