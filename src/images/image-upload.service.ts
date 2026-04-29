import {Injectable, Logger} from "@nestjs/common";

interface UploadResponseBody {
    readonly url?: unknown;
}

@Injectable()
export class ImageUploadService {
    private readonly logger = new Logger(ImageUploadService.name);
    private readonly uploadUrl = "https://img.eservice-hk.net/api.php?version=2";

    public async uploadImage(imageData: string, mimeType: string): Promise<string | undefined> {
        const formData = new FormData();
        const imageBytes = Buffer.from(imageData, "base64");

        formData.append("file", new Blob([new Uint8Array(imageBytes)], {type: mimeType}), this.getFileName(mimeType));

        try {
            const response = await fetch(this.uploadUrl, {
                method: "POST",
                body: formData,
                headers: {
                    Accept: "application/json",
                    Origin: "https://lihkg.com",
                },
                signal: AbortSignal.timeout(30_000),
            });
            const responseText = await response.text();

            if (!response.ok) {
                this.logger.error(`Image upload failed: ${response.status} ${response.statusText}: ${responseText}`);
                return undefined;
            }

            const responseBody = this.parseResponseBody(responseText);

            if (typeof responseBody.url !== "string" || responseBody.url.length === 0) {
                this.logger.error(`Image upload succeeded but no URL returned: ${responseText}`);
                return undefined;
            }

            return responseBody.url;
        } catch (error) {
            this.logger.error(`Image upload error: ${error instanceof Error ? error.message : String(error)}`);
            return undefined;
        }
    }

    private parseResponseBody(responseText: string): UploadResponseBody {
        const responseBody = JSON.parse(responseText) as UploadResponseBody;

        return responseBody;
    }

    private getFileName(mimeType: string): string {
        if (mimeType === "image/png") {
            return "image.png";
        }

        if (mimeType === "image/gif") {
            return "image.gif";
        }

        if (mimeType === "image/webp") {
            return "image.webp";
        }

        return "image.jpg";
    }
}
