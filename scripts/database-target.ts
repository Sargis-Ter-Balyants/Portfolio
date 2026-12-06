export function assertWriteTarget(
  uri: string | undefined,
  name: string | undefined,
  allowRemote: boolean,
) {
  if (!uri || !name)
    throw new Error("Specify a destination connection and database name");
  const match = /^mongodb:\/\/([^/?]+)(?:\/|\?|$)/.exec(uri);
  const hosts = match?.[1].split("@").at(-1)?.split(",") ?? [];
  const loopback =
    hosts.length > 0 &&
    hosts.every((host) =>
      /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host),
    );
  if (!loopback && !allowRemote)
    throw new Error("Remote writes require --allow-remote-write");
  return uri;
}
