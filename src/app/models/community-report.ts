export type CommunityReportStatus = 'pending' | 'reviewed' | 'dismissed';
export type CommunityReportStatusFilter = CommunityReportStatus | 'all';
export type CommunityReportAction = 'dismiss' | 'remove';
export type CommunityReportTargetType = 'post' | 'comment' | 'user';

export type CommunityReportPerson = {
  id: string;
  name: string;
  email: string;
};

export type CommunityReport = {
  id: string | number;
  targetType: CommunityReportTargetType;
  reason: string;
  details: string;
  status: CommunityReportStatus;
  createdAt: string | null;
  reporter: CommunityReportPerson | null;
  reportedUser: CommunityReportPerson | null;
  post: {
    id: string;
    text: string;
    groupName: string;
    published: boolean;
    mediaUrl: string;
  } | null;
  comment: {
    id: string;
    postId: string;
    text: string;
    active: boolean;
  } | null;
};

export type CommunityReportResolution = {
  id: string | number;
  status: CommunityReportStatus;
  resolved: number;
};
