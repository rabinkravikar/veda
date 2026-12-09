const UNAVAILABLE = 'Unavailable in this older saved report snapshot.';
const UNAVAILABLE_TITLE = 'Calculation-method details were not saved with this report.';

const textOrUnavailable = (value) => typeof value === 'string' && value.trim() ? value : UNAVAILABLE;

export const getNumerologyConventionDisplay = (conventions) => {
  const source = conventions && typeof conventions === 'object' && !Array.isArray(conventions)
    ? conventions
    : {};
  const letterValues = source.letterValues && typeof source.letterValues === 'object' && !Array.isArray(source.letterValues)
    ? Object.fromEntries(Object.entries(source.letterValues).filter(([letter, value]) =>
      /^[A-Z]$/.test(letter) && Number.isInteger(value) && value >= 1 && value <= 9
    ))
    : {};

  return {
    title: typeof source.title === 'string' && source.title.trim() ? source.title : UNAVAILABLE_TITLE,
    mulank: textOrUnavailable(source.mulank),
    bhagyank: textOrUnavailable(source.bhagyank),
    namank: textOrUnavailable(source.namank),
    nameComponents: textOrUnavailable(source.nameComponents),
    masterNumbers: textOrUnavailable(source.masterNumbers),
    grahaAnka: textOrUnavailable(source.grahaAnka),
    compatibility: textOrUnavailable(source.compatibility),
    interpretation: textOrUnavailable(source.interpretation),
    letterValues,
  };
};
