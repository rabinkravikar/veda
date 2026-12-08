import mongoose from 'mongoose';

const featureValues = ['free', 'paid', 'disabled'];
const jyotishaConfigSchema = new mongoose.Schema(
  {
    configKey: { type: String, required: true, unique: true, default: 'default' },
    isVisible: { type: Boolean, default: true },
    featureAccess: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        basicKundali: 'free',
        basicPlanetaryPositions: 'free',
        introductoryInterpretation: 'free',
        d1Chart: 'free',
        d9Chart: 'paid',
        d10Chart: 'paid',
        extendedVargas: 'paid',
        ashtakavarga: 'paid',
        vimshottariDasha: 'paid',
        currentTransits: 'paid',
        bhavaAndGrahaDrishti: 'paid',
      }),
      validate: {
        validator(value) {
          return value && typeof value === 'object' && !Array.isArray(value) &&
            Object.values(value).every((item) => featureValues.includes(item));
        },
        message: 'Feature access values must be free, paid, or disabled.',
      },
    },
    pdfContent: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    publicVisibility: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, minimize: false }
);

export const JyotishaConfig = mongoose.models.JyotishaConfig || mongoose.model('JyotishaConfig', jyotishaConfigSchema);
