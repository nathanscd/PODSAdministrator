import test from 'node:test';
import assert from 'node:assert/strict';
import { deduplicate } from './deduplicationService.js';

test('remove duplicatas por ID externo e URL', () => {
  const records = [
    { id_external: '1', title: 'Notícia A', source: 'ANEEL', original_url: 'https://www.gov.br/a?a=1#top' },
    { id_external: '1', title: 'Notícia A duplicada', source: 'ANEEL', original_url: 'https://www.gov.br/a' },
  ];
  assert.equal(deduplicate(records).length, 1);
});

test('remove títulos muito semelhantes na mesma fonte', () => {
  const records = [
    { title: 'ANEEL aprova modernização da medição inteligente', source: 'ANEEL', original_url: 'https://a' },
    { title: 'ANEEL aprova modernização da medição inteligente', source: 'ANEEL', original_url: 'https://b' },
  ];
  assert.equal(deduplicate(records).length, 1);
});
