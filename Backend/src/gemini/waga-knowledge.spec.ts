import { describe, expect, it } from 'vitest';
import {
  resolveNeighborhoodAliases,
  WAGA_DOMAIN_GLOSSARY,
  WAGA_FEW_SHOT_EXAMPLES,
} from './waga-knowledge.js';

describe('waga-knowledge', () => {
  it('resolves phonetic and Amharic neighborhood aliases', () => {
    expect(resolveNeighborhoodAliases('selam akaki akababi cement')).toContain(
      'Kality',
    );
    expect(resolveNeighborhoodAliases('ቃሊቲ ሲሚንቶ')).toContain('Kality');
    expect(resolveNeighborhoodAliases('near ayat roundabout')).toContain('CMC');
    expect(resolveNeighborhoodAliases('around lebu site')).toContain('Jemo');
    expect(resolveNeighborhoodAliases('edna mall delivery')).toContain('Bole');
  });

  it('returns empty array when no neighborhood is mentioned', () => {
    expect(resolveNeighborhoodAliases('20 bags dangote cement')).toEqual([]);
  });

  it('includes strict unit-separation rules in glossary and few-shot examples', () => {
    expect(WAGA_DOMAIN_GLOSSARY).toContain('50 kg bag');
    expect(WAGA_DOMAIN_GLOSSARY).toContain('quintal (100 kg)');
    expect(WAGA_FEW_SHOT_EXAMPLES).toContain('PROJECT_ESTIMATE');
    expect(WAGA_FEW_SHOT_EXAMPLES).toContain('OFF_TOPIC');
  });
});
