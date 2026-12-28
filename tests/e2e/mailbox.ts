import { createServer } from "node:net";

/**
 * A tiny mail server that keeps what the app sends. The app reaches it through
 * SMTP_URL=smtp://127.0.0.1:2525, see README.md.
 */
export async function openMailbox(port = 2525) {
  const messages: string[] = [];
  const server = createServer((socket) => {
    let body: string | null = null;
    let rest = "";
    socket.on("error", () => {});
    socket.write("220 ready\r\n");
    socket.on("data", (chunk) => {
      const lines = (rest + chunk).split("\r\n");
      rest = lines.pop() ?? "";
      for (const line of lines) {
        if (body !== null) {
          if (line !== ".") {
            body += `${line}\n`;
            continue;
          }
          messages.push(body);
          body = null;
          socket.write("250 ok\r\n");
        } else if (line === "DATA") {
          body = "";
          socket.write("354 go\r\n");
        } else if (line === "QUIT") socket.end("221 bye\r\n");
        else socket.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    /** Whether the newest message to this address holds this text. */
    has: (email: string, text: string) =>
      messages.findLast((message) => message.includes(`To: ${email}`))?.includes(text) ?? false,
    /** The link in the newest message to this address, or null. */
    linkTo(email: string, path: string) {
      const text = messages.findLast((message) => message.includes(`To: ${email}`));
      // Long lines are folded with "=" at the end, and "=" itself is written as "=3D".
      const plain = text?.replace(/=\n/g, "").replace(/=3D/g, "=");
      return plain?.match(new RegExp(`https?://\\S+${path}#[\\w-]+`))?.[0] ?? null;
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
