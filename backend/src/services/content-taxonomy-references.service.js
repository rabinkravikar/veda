const readTopicId = (record) => String(record?.taxonomyTopicId || '');

export const hasContentTaxonomyReferences = async ({
  topicId,
  useMongo,
  models = [],
  localCollections = [],
}) => {
  const id = String(topicId || '');
  if (!id) return false;

  if (useMongo) {
    const references = await Promise.all(models.map((Model) => Model.exists({ taxonomyTopicId: id })));
    return references.some(Boolean);
  }

  return localCollections.some((records) =>
    Array.isArray(records) && records.some((record) => readTopicId(record) === id)
  );
};
