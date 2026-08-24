type RequestId = number;

interface RpcSuccess<T> {
  jsonrpc: "2.0";
  id: RequestId;
  result: T;
}

interface RpcError {
  jsonrpc: "2.0";
  id: RequestId;
  error: string;
}

type RpcResponse<T> = RpcSuccess<T> | RpcError;

interface PendingRequest {
  resolve(value: unknown): void;
  reject(error: Error): void;
}

export class BitburnerApi {
  #socket: Bun.ServerWebSocket<unknown>;
  #nextRequestId = 1;
  #pending = new Map<RequestId, PendingRequest>();

  constructor(socket: Bun.ServerWebSocket<unknown>) {
    this.#socket = socket;
  }

  handleMessage(message: string | Buffer): void {
    let response: RpcResponse<unknown>;

    try {
      response = JSON.parse(message.toString()) as RpcResponse<unknown>;
    } catch {
      console.error("[bitburner] received invalid JSON");
      return;
    }

    const request = this.#pending.get(response.id);

    if (!request) {
      return;
    }

    this.#pending.delete(response.id);

    if ("error" in response) {
      request.reject(new Error(response.error));
      return;
    }

    request.resolve(response.result);
  }

  pushFile(filename: string, content: string, server: string): Promise<"OK"> {
    return this.#request("pushFile", {
      filename,
      content,
      server,
    });
  }

  deleteFile(filename: string, server: string): Promise<"OK"> {
    return this.#request("deleteFile", {
      filename,
      server,
    });
  }

  getDefinitionFile(): Promise<string> {
    return this.#request("getDefinitionFile");
  }

  #request<T>(method: string, params?: unknown): Promise<T> {
    const id = this.#nextRequestId++;

    const request = {
      jsonrpc: "2.0",
      id,
      method,
      ...(params === undefined ? {} : { params }),
    };

    return new Promise<T>((resolve, reject) => {
      this.#pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
      });

      this.#socket.send(JSON.stringify(request));
    });
  }
}
