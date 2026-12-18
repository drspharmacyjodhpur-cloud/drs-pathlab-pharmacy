export default {
  async fetch(request, env) {
    return new Response("DRS PATH LAB & PHARMACY", {
      headers: { "content-type": "text/plain" }
    });
  }
};
