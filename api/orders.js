// A portfolio build must never accept orders or Telegram updates.
export default {
  async fetch() {
    return new Response("Demo only", { status: 410 });
  },
};
