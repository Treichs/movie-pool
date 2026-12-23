/** Checks an id from a URL: the database raises an error on one it can't read. */
export const isUuid = (text: string) =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text);
