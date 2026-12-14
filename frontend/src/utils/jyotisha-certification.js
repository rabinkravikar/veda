// Exact Vimshottari date boundaries may be presented only when the calculation
// manifest explicitly records independent professional-ephemeris certification.
export const hasProfessionalEphemerisCertification = (calculationManifest) => (
  calculationManifest?.validation?.professionalEphemerisCertified === true
);
