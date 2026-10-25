export interface Engagement {
    amount?: number;
    estimatedTime?: number;
    message?: string;
    status?: string;
    success?: boolean;
    type?: string;
    url: string;
}
export interface EngagementCreateData {
    amount?: number;
    type: string;
    url: string;
}
