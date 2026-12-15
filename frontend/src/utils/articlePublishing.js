export const createAndPublishArticle = async ({ payload, create, approve, publish }) => {
  const response = await create(payload);
  const article = response?.data ?? response;
  if (!article?._id) throw new Error('The draft was saved without a record ID; publication did not run.');

  try {
    await approve(article._id);
    await publish(article._id);
  } catch (failure) {
    const error = new Error(failure?.message || 'Approval or publication was blocked.');
    error.createdArticle = article;
    error.cause = failure;
    throw error;
  }

  return article;
};
