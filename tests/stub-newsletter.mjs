export async function stubNewsletter(pageOrContext, { status = 200, posts = [] } = {}) {
  await pageOrContext.route('https://formal-salamander-546.convex.site/posts', route => route.fulfill({
    status,
    headers: { 'access-control-allow-origin': '*' },
    json: { posts },
  }));
  await pageOrContext.route(/^https:\/\/onthestand\.substack\.com\/embed(\?.*)?$/, route => route.fulfill({ body: 'Subscribe form' }));
}
