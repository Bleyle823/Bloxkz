export type ScreenId = "browser" | "sheet" | "terminal" | "files";

export type Every = "hour" | "day" | "week";

export type Agent = {
  id: string;
  name: string;
  role: string;
  brief: string;
  color: string;
};

export type ReceiptRef = {
  entryId: number;
  blobId: string;
  digest: string;
  arcTx: string;
};

export type ApprovalChip = {
  id: string;
  amount: string;
  status: "open" | "paid" | "declined";
};

export type ChatMessage = {
  id: string;
  role: "user" | "agent";
  agentId?: string;
  text: string;
  at: number;
  receipt?: ReceiptRef;
  approval?: ApprovalChip;
};

export type Thread = {
  id: string;
  agentId: string;
  title: string;
  primary: boolean;
  status: "idle" | "needs-you";
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
};

export type Screen = {
  id: ScreenId;
  label: string;
  heading: string;
  body: string[];
  updatedAt: number;
};

export type Computer = {
  id: string;
  name: string;
  control: "agent" | "user";
  focus: ScreenId;
  screens: Screen[];
  log: { at: number; text: string }[];
};

export type Routine = {
  id: string;
  agentId: string;
  title: string;
  every: Every;
  enabled: boolean;
  lastRunAt: number | null;
};

export type MemoryItem = {
  id: string;
  text: string;
  at: number;
  where: "walrus" | "local";
  entryId?: number;
  blobId?: string;
  digest?: string;
};

export type Approval = {
  id: string;
  threadId: string;
  messageId: string;
  amount: string;
  reason: string;
  status: "open" | "paid" | "declined";
};

export type WorkspaceFile = {
  name: string;
  you: { name: string };
  agents: Agent[];
  threads: Thread[];
  activeThreadId: string;
  computer: Computer;
  routines: Routine[];
  memories: MemoryItem[];
  approvals: Approval[];
};

export type ChainSnapshot = {
  agent: string | null;
  seller: string | null;
  agentUsdc: string | null;
  sellerUsdc: string | null;
  balanceError: string | null;
  cap: string;
  price: string;
  morseReady: boolean;
  welcome: { entryId: number; blobId: string; digest: string } | null;
  seal: { entryId: number; blobId: string } | null;
  latest: {
    entryId: number;
    blobId: string;
    digest: string;
    arcTx: string;
    readEntryId: number;
    readBlobId: string;
  } | null;
};

export type Envelope = {
  workspace: WorkspaceFile;
  chain: ChainSnapshot;
};
