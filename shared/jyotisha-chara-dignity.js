import { validateCharaKarakas } from './jyotisha-chara-karaka.js';
import {
  classifyParashariSignDignity,
  validateParashariDignityFacts,
} from './jyotisha-planetary-dignity.js';

/**
 * Join the existing BPHS Chapter 3 sign/degree category to each validated
 * Chara Karaka row. Callers must enforce the existing Chara and dignity field
 * permissions before requesting this projection. This adds no strength claim,
 * interpretation, or prediction.
 */
export const attachParashariDignityToCharaKarakas = (charaSource, dignitySource) => {
  const charaKarakas = validateCharaKarakas(charaSource);
  const dignityFacts = validateParashariDignityFacts(dignitySource);
  if (!charaKarakas || !dignityFacts) return null;

  const dignityByPlanet = new Map(dignityFacts.map(({ name, category }) => [name, category]));
  const enriched = [];
  for (const item of charaKarakas) {
    const category = dignityByPlanet.get(item.planet);
    const expectedCategory = classifyParashariSignDignity({
      name: item.planet,
      sign: item.sign,
      degreeInSign: item.degreeInSign,
    });
    if (!category || category !== expectedCategory) return null;
    enriched.push({ ...item, dignityCategory: category });
  }
  return enriched;
};
