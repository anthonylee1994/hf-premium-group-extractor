import {Module} from "@nestjs/common";

import {ImageSummaryService} from "./image-summary.service.js";
import {ImageUploadService} from "./image-upload.service.js";

@Module({
    providers: [ImageSummaryService, ImageUploadService],
    exports: [ImageSummaryService, ImageUploadService],
})
export class ImagesModule {}
