import React from 'react';
import KnowledgeModulePage from './KnowledgeModulePage.jsx';

const ENCYCLOPEDIA_TOPICS = [
  'Shad Darshanas', 'Nyaya', 'Vaisheshika', 'Samkhya', 'Yoga', 'Purva Mimamsa', 'Vedanta',
  'Purusharthas', 'Dharma', 'Artha', 'Kama', 'Moksha', 'Ashramas',
  'Sixteen Sanskaras', 'Pancha Mahabhutas', 'Prithvi', 'Apas', 'Agni', 'Vayu', 'Akasha',
  'Karma', 'Atman', 'Brahman', 'Devas and Devis', 'Rishis', 'Acharyas', 'Sampradayas',
  'Sanskrit terminology', 'Sacred places', 'Hindu philosophical systems',
];

export default function VedicKnowledgePage() {
  return <KnowledgeModulePage
    eyebrow="Vedic Encyclopedia"
    title="Vedic Knowledge & Hindu Philosophy"
    subtitle="A searchable encyclopedia framework for classical schools, life aims, rites of passage, philosophical concepts, teachers, traditions and sacred geography."
    moduleType="vedic_knowledge"
    topics={ENCYCLOPEDIA_TOPICS}
    notice="The topic index is a catalogue, not a substitute for cited entries. Historical, textual and lineage-specific claims appear only after Master Admin review; where lists or interpretations vary by source or sampradaya, the published entry should identify that context and its references."
  />;
}
