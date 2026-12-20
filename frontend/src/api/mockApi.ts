import { UserProfile, Document, DocumentsResponse ,CreditSummaryResponse} from './userApi';
import { FileCategory, UploadFileResponse } from './fileApi';
import { ChatMessage, CompletionRequest, ChatSession } from './chatApi';
import {
  mockUsers,
  mockUserProfile,
  mockDocuments,
  mockChatMessages,
  mockBillingPlans,
  mockPaymentHistory,
  mockTokenUsageRecords,
  mockFiles,
  mockAdminUsers,
  mockChatSessions,
  mockRevenueData,
} from './mockTestData'; // Import dữ liệu mock từ file mới

import type {
  AdminApiContract,
  AdminAiPrompt,
  AdminAiPromptRequest,
  AdminAiRoutingRule,
  AdminAiRoutingRuleRequest,
  AdminAiTemplate,
  AdminAiTemplateRequest,
  AdminConfigId,
  AdminDashboard,
  AdminUser,
} from './adminApi';

const MOCK_DELAY = 500; // milliseconds

// Dữ liệu người dùng đã đăng ký trong phiên mock (chỉ tồn tại trong bộ nhớ)
const registeredMockUsers = [...mockUsers];

// Biến để lưu trữ profile của người dùng đang đăng nhập trong mock session
let currentMockUser: UserProfile | null = null;

export const authApi = {
  login: async (credentials: any) => {
    console.log('MOCK API: authApi.login called with:', credentials);
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const user = registeredMockUsers.find(
          (u) => u.email === credentials.email && u.password === credentials.password
        );

        if (user) {
          currentMockUser = user.profile; // Lưu profile của người dùng đăng nhập
          resolve({
            success: true,
            message: 'Đăng nhập thành công',
            token: `mock_jwt_token_${user.profile.id}`, // Trả về token dựa trên ID người dùng
          });
        } else {
          reject({
            response: {
              data: {
                success: false,
                message: 'Email hoặc mật khẩu không đúng.',
              },
            },
          });
        }
      }, MOCK_DELAY);
    });
  },

  register: async (userData: any) => {
    console.log('MOCK API: authApi.register called with:', userData); // Thêm log để kiểm tra
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Kiểm tra xem email đã tồn tại chưa
        if (registeredMockUsers.some((u) => u.email === userData.email)) {
          return reject({
            response: {
              data: {
                success: false,
                message: 'Email đã tồn tại.',
              },
            },
          });
        }

        // Thêm người dùng mới vào danh sách (chỉ trong bộ nhớ mock)
        const newUserProfile: UserProfile = { ...mockUserProfile, id: Date.now(), email: userData.email, fullName: userData.fullName, role: 'ROLE_USER' };
        registeredMockUsers.push({ email: userData.email, password: userData.password, profile: newUserProfile });
        console.log('MOCK API: New user registered:', newUserProfile); // Log người dùng mới

        resolve({ // Trả về thành công
          success: true,
          message: 'Tạo tài khoản thành công',
        });
      }, MOCK_DELAY);
    });
  },

  logout: async () => {
    console.log('MOCK API: authApi.logout called');
    return new Promise((resolve) => {
      currentMockUser = null; // Xóa profile người dùng khi đăng xuất
      setTimeout(() => {
        resolve({ success: true, message: 'Đăng xuất thành công' });
      }, MOCK_DELAY);
    });
  },

  forgotPassword: async (email: string) => {
    console.log('MOCK API: authApi.forgotPassword called with:', email);
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: `Yêu cầu đặt lại mật khẩu đã được gửi đến ${email}` });
      }, MOCK_DELAY);
    });
  },
};

export const userApi = {
  getPaymentTransactions: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
  }),
  getProfile: async () => {
    return new Promise<UserProfile>((resolve, reject) => {
      setTimeout(() => {
        if (currentMockUser) {
          resolve(currentMockUser);
        } else {
          reject(new Error('No user logged in'));
        }
      }, MOCK_DELAY);
    });
  },
  getCreditSummary: async (): Promise<CreditSummaryResponse> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          message: 'OK',
          data: {
            userId: currentMockUser?.id?.toString() ?? 'mock-user',
            packageType: 'PREMIUM',
            subscriptionExpireDate: '2027-03-10T09:39:43',
            monthly: {
              allocated: 1500,
              remaining: 1500,
              cycleStart: '2026-09-09T09:39:43',
              cycleEnd: '2026-10-09T09:39:43',
            },
            purchased: {
              balance: 500,
              purchasedAt: '2026-09-11T20:05:50',
              expireAt: '2026-10-11T20:05:50',
            },
          },
          statusCode: 200,
          errorType: null,
        });
      }, MOCK_DELAY);
    });
  },

  getDocuments: async (page: number, size: number) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const start = page * size;
        const end = start + size;
        resolve({
          content: mockDocuments.slice(start, end),
          totalPages: Math.ceil(mockDocuments.length / size),
          totalElements: mockDocuments.length,
        });
      }, MOCK_DELAY);
    });
  },
};

export const fileApi = {
  uploadFiles: async (formData: FormData, onUploadProgress?: (progressEvent: any) => void) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const file = formData.get('file') as File;
        const category = formData.get('category') as FileCategory;
        if (onUploadProgress) {
          onUploadProgress({ loaded: 50, total: 100, progress: 50 });
        }
        setTimeout(() => {
          if (onUploadProgress) {
            onUploadProgress({ loaded: 100, total: 100, progress: 100 });
          }
          resolve({
            fileId: `mock_file_${Date.now()}`,
            fileName: file.name,
            fileUrl: `https://mock-storage.com/${file.name}`,
            fileSize: file.size,
            category: category,
          });
        }, MOCK_DELAY / 2);
      }, MOCK_DELAY);
    });
  },

  deleteFile: async (fileId: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: `File ${fileId} deleted.` });
      }, MOCK_DELAY);
    });
  },

  getFiles: async (params?: any) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        if (params?.category) {
          resolve(mockFiles.filter((file) => file.category === params.category));
          return;
        }
        resolve(mockFiles);
      }, MOCK_DELAY);
    });
  },

  exportWordDraft: async (payload: any) => {
    if (payload.exportFormat === 'PDF') {
      throw new Error('Xuất PDF không khả dụng trong chế độ dữ liệu giả');
    }
    return new Promise((resolve) => {
      setTimeout(() => {
        const mockContent = "Mock DOCX content";
        const blob = new Blob([mockContent], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
        resolve(blob);
      }, MOCK_DELAY);
    });
  },
};

export const chatApi = {
  generateCompletion: async (payload: CompletionRequest) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        // Simulate SSE by returning a mock response that looks like a stream chunk
        resolve({
          data: `data: {"type": "content", "text": "Đây là nội dung tóm tắt mock cho sessionId ${payload.sessionId}."}\n\ndata: {"type": "verify_done", "actualCreditDeducted": 0.5, "refundedCredit": 0, "currentBalance": 349.5}\n\n`,
          headers: { 'content-type': 'text/event-stream' },
          status: 200,
        });
      }, MOCK_DELAY);
    });
  },

  getChatHistory: async (sessionId: number) => {
    return new Promise<{ messages: ChatMessage[] }>((resolve) => {
      setTimeout(() => {
        const session = mockChatSessions.find((item) => item.sessionId === sessionId);
        const messages = session ? mockChatMessages : mockChatMessages;
        resolve({ messages });
      }, MOCK_DELAY);
    });
  },

  pinContext: async (sessionId: number, payload: { htmlContent: string }) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: `Context pinned for session ${sessionId}` });
      }, MOCK_DELAY);
    });
  },

  createChatSession: async (payload: { tagId: string; sessionName: string }) => {
    return new Promise<ChatSession>((resolve) => {
      setTimeout(() => {
        resolve({
          sessionId: Math.floor(Math.random() * 1000),
          tagId: payload.tagId,
          sessionName: payload.sessionName,
          currentEditorContent: '',
          createdAt: new Date().toISOString(),
        });
      }, MOCK_DELAY);
    });
  },

  updateEditorContent: async (sessionId: number, payload: { htmlContent: string }) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: `Editor content updated for session ${sessionId}` });
      }, MOCK_DELAY);
    });
  },
};

// --- Mock AI API ---
export const aiApi = {
  generateCompletion: async (data: any) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: 'AI completion generated (mock)' });
      }, MOCK_DELAY);
    });
  },
  getChatHistory: async (sessionId: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ messages: mockChatMessages });
      }, MOCK_DELAY);
    });
  },
  getTemplates: async (topicCode: string) => {
  return {
    success: true,
    message: 'Templates loaded from mock',
    data: {
      topicCode,
      templates: [],
      invalidTemplates: [],
    },
    statusCode: 200,
    errorType: null,
  };
},
selectTemplate: async (data: {
  sessionUuid: string;
  topicCode: string;
  templateCode: string;
}) => {
  return {
    success: true,
    message: 'Template selected successfully (mock)',
    data,
    statusCode: 200,
    errorType: null,
  };
},

  pinContext: async (sessionId: string, data: { documentId: string; content: string }) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: 'Context pinned (mock)' });
      }, MOCK_DELAY);
    });
  },
};

// --- Mock Admin API ---
const mockAiPrompts: AdminAiPrompt[] = [];
const mockAiTemplates: AdminAiTemplate[] = [];
const mockAiRoutingRules: AdminAiRoutingRule[] = [];

export const adminApi: AdminApiContract = {
  getDashboard: async () => ({
    success: true,
    message: 'OK',
    data: {
      userCount: 1250,
      activeUserCount: 340,
      transactionCount: 86,
      aiUsageCount: 4210,
      creditsConsumed: 874.5,
      revenueToday: 1500000,
      revenueMonth: 28500000,
      asOfDate: '2026-09-14',
    },
    statusCode: 200,
    errorType: null,
  }),

  getUsers: async () => ({
    success: true,
    message: 'OK',
    data: mockAdminUsers,
    statusCode: 200,
    errorType: null,
  }),

  getUser: async (userId: string) => ({
    success: true,
    message: 'OK',
    data: mockAdminUsers.find(
      user => String(user.userId) === String(userId)
    ),
    statusCode: 200,
    errorType: null,
  }),

  getUserCreditSummary: async (userId: string) => ({
    success: true,
    message: 'OK',
    data: {
      userId,
      packageType: 'PREMIUM',
      subscriptionExpireDate: '2026-10-15T23:00:00',
      monthly: {
        allocated: 1000,
        remaining: 850,
        cycleStart: '2026-09-15T23:00:00',
        cycleEnd: '2026-10-15T23:00:00',
      },
      purchased: {
        balance: 500,
        purchasedAt: '2026-09-15T23:00:00',
        expireAt: '2026-10-15T23:00:00',
      },
      aiCallCount: 12,
      recentInvoices: [],
    },
    statusCode: 200,
    errorType: null,
  }),
  

  updateUser: async (userId, data) => ({
    success: true,
    message: 'Updated',
    data: {
      userId,
      ...data,
    },
    statusCode: 200,
    errorType: null,
  }),

  getPackages: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
    errorType: null,
  }),
  

  getPackage: async () => ({
    success: true,
    message: 'OK',
    data: null,
    statusCode: 200,
    errorType: null,
  }),

  updatePackage: async (_packageType, data) => ({
    success: true,
    message: 'Updated',
    data,
    statusCode: 200,
    errorType: null,
  }),

  getModelPackages: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
    errorType: null,
  }),

  updateModelCreditRate: async (id, creditRate) => ({
    success: true,
    message: 'Updated',
    data: { id, creditRate },
    statusCode: 200,
    errorType: null,
  }),

  getPaymentInvoices: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
    errorType: null,
  }),

  getPaymentTransactions: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
    errorType: null,
  }),

  getPaymentInvoice: async invoiceId => ({
    success: true,
    message: 'OK',
    data: { invoiceId },
    statusCode: 200,
    errorType: null,
  }),

  getBankConfigs: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
    errorType: null,
  }),

  getBankConfigById: async id => ({
    success: true,
    message: 'OK',
    data: { id },
    statusCode: 200,
    errorType: null,
  }),

  createBankConfig: async data => ({
    success: true,
    message: 'Created',
    data,
    statusCode: 200,
    errorType: null,
  }),

  updateBankConfig: async (id, data) => ({
    success: true,
    message: 'Updated',
    data: { id, ...data },
    statusCode: 200,
    errorType: null,
  }),

  activateBankConfig: async id => ({
    success: true,
    message: 'Activated',
    data: { id },
    statusCode: 200,
    errorType: null,
  }),

  deleteBankConfig: async id => ({
    success: true,
    message: 'Deleted',
    data: { id },
    statusCode: 200,
    errorType: null,
  }),
  getRevenue: async (range) => ({
    success: true,
    message: 'OK',
    data: {
      range,
      from: '',
      to: '',
      totalRevenue: 0,
      paidInvoiceCount: 0,
    },
    statusCode: 200,
    errorType: null,
  }),

  getAiUsage: async (range) => ({
    success: true,
    message: 'OK',
    data: {
      range,
      from: '',
      to: '',
      transactionCount: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      creditsConsumed: 0,
    },
    statusCode: 200,
    errorType: null,
  }),
  getTopAssistants: async () => ({
    success: true,
    message: 'OK',
    data: [],
    statusCode: 200,
    errorType: null,
  }),

  getAiPrompts: async () => ({
    success: true,
    message: 'OK',
    data: [...mockAiPrompts],
    statusCode: 200,
    errorType: null,
  }),

  getAiPrompt: async (id: AdminConfigId) => ({
    success: true,
    message: 'OK',
    data: mockAiPrompts.find(prompt => String(prompt.id) === String(id)) ?? null,
    statusCode: 200,
    errorType: null,
  }),

  createAiPrompt: async (data: AdminAiPromptRequest) => {
    const prompt: AdminAiPrompt = { ...data, id: Date.now() };
    mockAiPrompts.push(prompt);
    return {
      success: true,
      message: 'Created',
      data: prompt,
      statusCode: 200,
      errorType: null,
    };
  },

  updateAiPrompt: async (id: AdminConfigId, data: AdminAiPromptRequest) => {
    const index = mockAiPrompts.findIndex(prompt => String(prompt.id) === String(id));
    if (index < 0) {
      throw new Error('Không tìm thấy prompt mock để cập nhật.');
    }

    mockAiPrompts[index] = { ...data, id };
    return {
      success: true,
      message: 'Updated',
      data: mockAiPrompts[index],
      statusCode: 200,
      errorType: null,
    };
  },

  deleteAiPrompt: async (id: AdminConfigId) => {
    const index = mockAiPrompts.findIndex(prompt => String(prompt.id) === String(id));
    if (index < 0) {
      throw new Error('Không tìm thấy prompt mock để xóa.');
    }

    mockAiPrompts.splice(index, 1);
    return {
      success: true,
      message: 'Deleted',
      data: { id },
      statusCode: 200,
      errorType: null,
    };
  },

  getAiTemplates: async () => ({
    success: true,
    message: 'OK',
    data: [...mockAiTemplates],
    statusCode: 200,
    errorType: null,
  }),

  getAiTemplate: async (id: AdminConfigId) => ({
    success: true,
    message: 'OK',
    data: mockAiTemplates.find(template => String(template.id) === String(id)) ?? null,
    statusCode: 200,
    errorType: null,
  }),

  createAiTemplate: async (data: AdminAiTemplateRequest) => {
    const template: AdminAiTemplate = { ...data, id: Date.now() };
    mockAiTemplates.push(template);
    return {
      success: true,
      message: 'Created',
      data: template,
      statusCode: 200,
      errorType: null,
    };
  },

  updateAiTemplate: async (id: AdminConfigId, data: AdminAiTemplateRequest) => {
    const index = mockAiTemplates.findIndex(template => String(template.id) === String(id));
    if (index < 0) {
      throw new Error('Không tìm thấy template mock để cập nhật.');
    }

    mockAiTemplates[index] = { ...data, id };
    return {
      success: true,
      message: 'Updated',
      data: mockAiTemplates[index],
      statusCode: 200,
      errorType: null,
    };
  },

  deleteAiTemplate: async (id: AdminConfigId) => {
    const index = mockAiTemplates.findIndex(template => String(template.id) === String(id));
    if (index < 0) {
      throw new Error('Không tìm thấy template mock để xóa.');
    }

    mockAiTemplates.splice(index, 1);
    return {
      success: true,
      message: 'Deleted',
      data: { id },
      statusCode: 200,
      errorType: null,
    };
  },

  getAiRoutingRules: async () => ({
    success: true,
    message: 'OK',
    data: [...mockAiRoutingRules],
    statusCode: 200,
    errorType: null,
  }),

  getAiRoutingRule: async (id: AdminConfigId) => ({
    success: true,
    message: 'OK',
    data: mockAiRoutingRules.find(rule => String(rule.id) === String(id)) ?? null,
    statusCode: 200,
    errorType: null,
  }),

  createAiRoutingRule: async (data: AdminAiRoutingRuleRequest) => {
    const rule: AdminAiRoutingRule = { ...data, id: Date.now() };
    mockAiRoutingRules.push(rule);
    return {
      success: true,
      message: 'Created',
      data: rule,
      statusCode: 200,
      errorType: null,
    };
  },

  updateAiRoutingRule: async (id: AdminConfigId, data: AdminAiRoutingRuleRequest) => {
    const index = mockAiRoutingRules.findIndex(rule => String(rule.id) === String(id));
    if (index < 0) {
      throw new Error('Không tìm thấy routing rule mock để cập nhật.');
    }

    mockAiRoutingRules[index] = { ...data, id };
    return {
      success: true,
      message: 'Updated',
      data: mockAiRoutingRules[index],
      statusCode: 200,
      errorType: null,
    };
  },

  deleteAiRoutingRule: async (id: AdminConfigId) => {
    const index = mockAiRoutingRules.findIndex(rule => String(rule.id) === String(id));
    if (index < 0) {
      throw new Error('Không tìm thấy routing rule mock để xóa.');
    }

    mockAiRoutingRules.splice(index, 1);
    return {
      success: true,
      message: 'Deleted',
      data: { id },
      statusCode: 200,
      errorType: null,
    };
  },
  
};


// --- Mock Credit API ---
export const creditApi = {
  estimateCredits: async (data: any) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const base = data.tokens || data.wordCount || 1000;
        const inputCreditEstimate = parseFloat((base * 0.0012).toFixed(2));
        const outputCreditEstimate = parseFloat((base * 0.0024).toFixed(2));
        resolve({
          inputCreditEstimate,
          outputCreditEstimate,
          totalCreditHold: parseFloat((inputCreditEstimate + outputCreditEstimate).toFixed(2)),
        });
      }, MOCK_DELAY);
    });
  },
  getBalance: async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ balance: currentMockUser ? currentMockUser.creditBalance : 0 });
      }, MOCK_DELAY);
    });
  },
  generateVietQR: async (data: { amount: number; description: string }) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ qrCodeUrl: 'mock_qr_code_url', invoiceId: 'mock_invoice_id' });
      }, MOCK_DELAY);
    });
  },
};

// --- Mock Session API ---
export const sessionApi = {
  createSession: async (assistantId: string, sessionName: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const newSession: ChatSession & { sessionUuid: string; status: string } = {
        sessionId: Math.floor(Math.random() * 1000),
        sessionUuid: crypto.randomUUID(),
        tagId: assistantId,
        sessionName,
        currentEditorContent: '',
        createdAt: new Date().toISOString(),
        status: 'DRAFT',
      };
        mockChatSessions.push(newSession);
        resolve({
          success: true,
          message: 'Thành công',
          data: newSession,
          statusCode: 200,
        });
      }, MOCK_DELAY);
    });
  },
  getSessions: async (assistantId: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const sessions = mockChatSessions.filter((session) => session.tagId === assistantId);
        resolve({ data: sessions });
      }, MOCK_DELAY);
    });
  },
  getSession: async (sessionId: string) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const session = mockChatSessions.find((session) => session.sessionId === parseInt(sessionId));
        if (session) {
          resolve({ data: session });
        } else {
          reject(new Error('Session not found'));
        }
      }, MOCK_DELAY);
    });
  },
  saveDraft: async (
    sessionId: string,
    data: {
      formData: any;
      editorText: string;
    }
  ) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const session = mockChatSessions.find(
          s => s.sessionId === parseInt(sessionId)
        );

        if (!session) {
          reject(new Error('Session not found'));
          return;
        }

        session.formData = data.formData;
        session.currentEditorContent = data.editorText;

        resolve({ data: session });
      }, MOCK_DELAY);
    });
  },

  deleteSession: async (sessionId: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const index = mockChatSessions.findIndex((session) => session.sessionId === parseInt(sessionId));
        if (index !== -1) {
          mockChatSessions.splice(index, 1);
          resolve({ success: true, message: `Session ${sessionId} deleted.` });
        } else {
          resolve({ success: false, message: `Session ${sessionId} not found.` });
        }
      }, MOCK_DELAY);
    });
  },
  getSessionMessages: async (sessionId: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const messages = mockChatMessages.filter((msg) => msg.sessionId === parseInt(sessionId));
        resolve(messages);
      }, MOCK_DELAY);
    });
  },
  createSessionMessages: async (sessionId: string, content: string) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const newMessage: ChatMessage = {
          id: Date.now(),
          sessionId: parseInt(sessionId),
          content,
          sender: 'user',
          timestamp: new Date().toISOString(),
        };
        mockChatMessages.push(newMessage);
        resolve(newMessage);
      }, MOCK_DELAY);
    });
  },
};  