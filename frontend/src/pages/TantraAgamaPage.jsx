import React from 'react';
import KnowledgeModulePage from './KnowledgeModulePage.jsx';

const TRADITIONS = [
  'Shaiva Agama', 'Shakta Tantra', 'Vaishnava Agama', 'Pancharatra',
  'Shaiva Siddhanta', 'Kashmir Shaivism', 'Sri Vidya', 'Kaula traditions',
  'Other recognized traditions',
];

export default function TantraAgamaPage() {
  return <KnowledgeModulePage
    eyebrow="Tantra & Agama Shastra"
    title="Tantra & Agama Knowledge Library"
    subtitle="A searchable, Master Admin-curated library for historical and philosophical study of Agamic and Tantric traditions."
    moduleType="tantra_agama"
    topics={TRADITIONS}
    notice="Scholarly descriptions are distinct from initiation-restricted practice. Mantra, yantra, ritual, upasana and guru–shishya topics are presented only as reviewed context; no diksha-only instructions or transmissions are supplied here. Where practice varies by lineage, entries must be marked tradition-dependent and direct students to an appropriate qualified Guru."
  />;
}
