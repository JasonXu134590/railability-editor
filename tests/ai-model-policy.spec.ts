import { expect, test } from '@playwright/test'
import { modelPolicy } from '../src/ai/providers/modelPolicy'

const params = (model: string, connectionTest = false) =>
  modelPolicy({ model, maxTokens: 2000 }, connectionTest).params

test('Kimi fixed sampling and model-specific thinking switches', () => {
  for (const model of ['kimi-k2.5', 'kimi-k2.6', 'kimi-k2.7-code-highspeed', 'kimi-k3', 'kimi-k3.1-pro'])
    expect(params(model)).not.toHaveProperty('temperature')
  expect(params('kimi-k2.6', true).thinking).toEqual({ type: 'disabled' })
  expect(params('kimi-k2.7-code', true)).not.toHaveProperty('thinking')
  expect(params('moonshotai/kimi-k2.6:free', true)).toEqual(params('kimi-k2.6', true))
})

test('GLM and DeepSeek connection tests respect forced thinking', () => {
  expect(params('glm-4.7', true).thinking).toEqual({ type: 'disabled' })
  for (const model of ['glm-5.3', 'glm-5.3-flash', 'glm-5.4'])
    expect(params(model, true)).not.toHaveProperty('thinking')
  expect(params('deepseek-flash', true)).toEqual({ thinking: { type: 'disabled' }, max_tokens: 2000 })
  expect(params('deepseek-flash')).not.toHaveProperty('thinking')
  expect(params('Pro/zai-org/GLM-5.2', true).thinking).toEqual({ type: 'disabled' })
  expect(params('deepseek-ai/DeepSeek-Flash', true)).toEqual(params('deepseek-flash', true))
})

test('OpenAI reasoning requests use completion limits and generic providers retain defaults', () => {
  for (const model of ['o3-mini', 'o4-mini', 'gpt-5', 'gpt-5-mini']) {
    const request = params(model)
    expect(request).not.toHaveProperty('temperature')
    expect(request.max_completion_tokens).toBe(2000)
    expect(request).not.toHaveProperty('max_tokens')
  }
  expect(params('gpt-4.1-mini').temperature).toBe(0.2)
  expect(params('custom')).toEqual({ temperature: 0.2, max_tokens: 2000 })
})

test('model names alone control parameters and reasoning replay across gateways', () => {
  for (const model of ['kimi-k3', 'glm-4.7', 'deepseek-v4-flash', 'gpt-4.1-mini', 'o3', 'custom']) {
    for (const baseUrl of ['https://api.openai.com/v1', 'https://api.moonshot.cn/v1', 'http://localhost:11434/v1']) {
      const config = { model: ' Gateway/Org/' + model.toUpperCase() + ':free ', baseUrl }
      for (const probe of [false, true])
        expect(modelPolicy(config, probe)).toEqual(modelPolicy({ model }, probe))
    }
  }
  expect(modelPolicy({ model: 'custom/kimi-k3:free' }).replayReasoning).toBe(true)
  expect(modelPolicy({ model: 'custom/not-kimi-k3' }).replayReasoning).toBe(false)
})
