export interface AppConfig {
    readonly targetGroupName: string;
    readonly targetSenderName: string;
    readonly messageLimit: number;
}

export const appConfig: AppConfig = {
    targetGroupName: "HF ❤Premium 誇誇群❤",
    targetSenderName: "Alex Chu",
    messageLimit: 200,
};
