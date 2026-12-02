import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, normalizeText, classification } from './normalizationService.js';

 test('normaliza texto e URL', () => {
  assert.equal(normalizeText('  Medição   Inteligente '), 'medicao inteligente');
  assert.equal(normalizeUrl('https://www.gov.br/noticia?a=1#topo'), 'https://www.gov.br/noticia');
});

test('classifica medidores inteligentes com Eletra', () => {
  const result = classification({
    title: 'Eletra participa de licitação de medidores inteligentes e telemedição',
    description: 'Pregão para smart meters e AMI.',
  });
  assert.equal(result.category, 'Licitações');
  assert.ok(result.relevance_score >= 50);
  assert.ok(result.company_mentions.includes('eletra'));
});
