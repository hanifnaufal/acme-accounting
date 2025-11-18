export class FileIOError extends Error {
  constructor(message: string, cause?: Error) {
    super(message);
    this.name = 'FileIOError';
    if (cause) {
      this.cause = cause;
    }
  }
}
