import {spawn} from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import {Injectable, Logger} from "@nestjs/common";

const codexTimeoutMs = 180_000;
const defaultSandboxMode = "read-only";

@Injectable()
export class ImageSummaryService {
    private readonly logger = new Logger(ImageSummaryService.name);

    public async summarizeImage(imageData: string, mimeType: string): Promise<string | undefined> {
        const workDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "hf-image-summary-"));
        const imagePath = path.join(workDirectory, `image${this.getFileExtension(mimeType)}`);
        const outputPath = path.join(workDirectory, "summary.txt");

        try {
            await fs.writeFile(imagePath, Buffer.from(imageData, "base64"));
            await this.runCodex(outputPath, this.buildPrompt(), imagePath);

            const summary = (await fs.readFile(outputPath, "utf8")).trim();

            return summary.length > 0 ? summary : undefined;
        } catch (error) {
            this.logger.error(`Image summary failed: ${error instanceof Error ? error.message : String(error)}`);
            return undefined;
        } finally {
            await fs.rm(workDirectory, {force: true, recursive: true});
        }
    }

    private buildPrompt(): string {
        return "Summarize this image for a WhatsApp message database. Return only one concise Cantonese sentence, with no markdown.";
    }

    private buildCommand(outputPath: string, imagePath: string): string[] {
        return ["exec", "--skip-git-repo-check", "--sandbox", process.env.CODEX_SANDBOX_MODE ?? defaultSandboxMode, "--color", "never", "--output-last-message", outputPath, "--image", imagePath, "-"];
    }

    private async runCodex(outputPath: string, prompt: string, imagePath: string): Promise<void> {
        const command = this.buildCommand(outputPath, imagePath);

        await new Promise<void>(function runCodexProcess(resolve: () => void, reject: (reason?: unknown) => void) {
            const childProcess = spawn("codex", command, {
                stdio: ["pipe", "ignore", "pipe"],
            });
            let stderr = "";
            let settled = false;
            const timeout = setTimeout(function killTimedOutProcess() {
                settled = true;
                childProcess.kill("SIGTERM");
                reject(new Error(`codex exec timed out after ${codexTimeoutMs}ms`));
            }, codexTimeoutMs);

            childProcess.stderr.on("data", function collectStderr(chunk: Buffer) {
                stderr += chunk.toString();
            });

            childProcess.on("error", function handleError(error) {
                if (settled) {
                    return;
                }

                settled = true;
                clearTimeout(timeout);
                reject(error);
            });

            childProcess.on("close", function handleClose(exitCode) {
                if (settled) {
                    return;
                }

                settled = true;
                clearTimeout(timeout);

                if (exitCode === 0) {
                    resolve();
                    return;
                }

                reject(new Error(`codex exec exited with code ${exitCode}: ${stderr.trim()}`));
            });

            childProcess.stdin.end(prompt);
        });
    }

    private getFileExtension(mimeType: string): string {
        if (mimeType === "image/png") {
            return ".png";
        }

        if (mimeType === "image/gif") {
            return ".gif";
        }

        if (mimeType === "image/webp") {
            return ".webp";
        }

        return ".jpg";
    }
}
