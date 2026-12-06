import * as React from 'react';

export type AppLanguage = 'en' | 'vi';

const LANG_STORAGE_KEY = 'dcc.lang';

const TRANSLATIONS = {
  en: {
    // Sidebar & Navigation
    'nav.overview': 'Overview',
    'nav.dcdrTopology': 'DC–DR Live Map',
    'nav.servers': 'Servers',
    'nav.services': 'VM Services',
    'nav.cicd': 'CI/CD & Deploy',
    'nav.cloudApps': 'Cloud Apps',
    'nav.monitoring': 'Monitoring',
    'nav.portalAnalytics': 'Portal Analytics',
    'nav.argocd': 'ArgoCD',
    'nav.docker': 'Docker',
    'nav.minioStorage': 'MinIO Storage',
    'nav.webTerminal': 'Bastion Terminal',
    'nav.logs': 'Logs',
    'nav.logsViewer': 'System Logs',
    'nav.settings': 'Settings',
    'brand.subtitle': 'local console',

    // TopBar Page Titles
    'title.overview': 'System Overview',
    'title.dcdrTopology': 'DC–DR Live Topology & Drill Monitor',
    'title.servers': 'Servers',
    'title.services': 'VM Services & Journalctl',
    'title.cicd': 'CI/CD & Deploy Monitors',
    'title.cloudApps': 'Cloud Apps',
    'title.monitoring': 'Server Monitoring',
    'title.argocd': 'ArgoCD GitOps',
    'title.docker': 'Docker Management',
    'title.minioStorage': 'MinIO Object Storage (DC / DR)',
    'title.webTerminal': 'Bastion Web Terminal',
    'title.logs': 'Log Viewer',
    'title.audit': 'Audit History',
    'title.settings': 'Settings & Integrations',

    // TopBar Status
    'status.backend': 'Backend',
    'status.docker': 'Docker',
    'status.live': 'Live',
    'status.offline': 'Offline',
    'alert.serverOfflineTitle': 'Server disconnected',
    'alert.serverOnlineTitle': 'Server reconnected',
    'overview.loadMonitorTitle': 'Load, Interactions & Connections Over Time',
    'overview.loadMonitorSub': 'Realtime TCP connections, Portal Interactions/API calls & CPU% per server',
    'overview.activeConnections': 'Active Connections',
    'overview.loadAvg1m': 'Load Avg (1m)',
    'overview.interactions1m': 'Interactions / API (1m)',
    'overview.rootClusterTitle': 'Root SSH Servers Live Status',
    'overview.rootClusterSub': 'Realtime 6s heartbeat across root SSH hosts (DC / DR)',
    'overview.onlineCount': 'active',
    'overview.hide': 'Hide',
    'overview.show': 'Show',
    'status.checking': 'Checking',

    // Common Actions
    'common.refresh': 'Refresh',
    'common.refreshCurrentPage': 'Refresh status and current page data',
    'common.search': 'Search',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.test': 'Test',
    'common.switch': 'Switch',
    'common.active': 'Active',
    'common.selected': 'Selected',

    // Overview
    'overview.cpu': 'CPU Usage',
    'overview.memory': 'Memory',
    'overview.disk': 'Disk Usage',
    'overview.network': 'Network I/O',
    'overview.host': 'Host Details',
    'overview.volumes': 'Disk Volumes',
    'overview.dockerSummary': 'Docker Engine',
    'overview.integrations': 'Integrations',
    'overview.customChecks': 'Customized Checks',

    // Monitoring
    'monitoring.subtitle': 'Live time-series metrics for the selected server, useful for observing resource load during tests.',
    'monitoring.server': 'Server',
    'monitoring.timeRange': 'Metric history range',
    'monitoring.samples': 'samples',
    'monitoring.pauseLive': 'Pause live',
    'monitoring.resumeLive': 'Resume live',
    'monitoring.currentValue': 'Current value',
    'monitoring.waiting': 'Waiting for first sample',
    'monitoring.resourceUsage': 'Resource usage over time',
    'monitoring.live': 'Live stream connected',
    'monitoring.reconnecting': 'Reconnecting',
    'monitoring.connecting': 'Connecting to metrics stream',
    'monitoring.loading': 'Loading metric history...',
    'monitoring.noServer': 'Select or add a server to view metrics.',
    'monitoring.loadFailed': 'Unable to load server metrics',
    'monitoring.received': 'Received',
    'monitoring.sent': 'Sent',
    'monitoring.retentionNote': 'History is held in the backend memory buffer and is limited by the configured metrics history size.',
    'monitoring.updatedAt': 'Last sample',

    // Servers
    'servers.add': 'Add SSH Server',
    'servers.discover': 'Discover VMs',
    'servers.servicesLogs': 'Services & Logs',
    'servers.localWorkstation': 'Local Workstation',
    'servers.remoteSection': 'Remote SSH Hosts & VMs',

    // VM Services
    'services.title': 'Systemd Services',
    'services.hideSystem': 'Hide system services',
    'services.streamLive': 'Stream Live',
    'services.restart': 'Restart',
    'services.tailFile': 'Tail File',
    'services.targetVm': 'Target Server / VM:',

    // CI/CD
    'cicd.addJenkins': 'Add Jenkins',
    'cicd.addMonitor': 'Add Deploy Monitor',
    'cicd.monitorsTitle': 'Deploy & Health Monitors',
    'cicd.autoRefresh': 'Auto-refresh',
    'cicd.verifyAll': 'Verify All',
    'cicd.verify': 'Verify',
    'cicd.build': 'Build',
    'cicd.buildNow': 'Build Now',
    'cicd.console': 'Console',
    'cicd.jobsTitle': 'Jenkins Servers & Jobs',

    // Cloud Apps
    'cloud.subtitle': 'A focused view of frontend, backend, and database services across your cloud providers.',
    'cloud.addConnection': 'Add Connection',
    'cloud.refreshAll': 'Refresh All',
    'cloud.autoRefresh': 'Auto (30s)',
    'cloud.all': 'All',
    'cloud.filterLayer': 'Filter by service group',
    'cloud.filterProvider': 'Filter by provider',
    'cloud.filterStatus': 'Filter by status',
    'cloud.status': 'Status',
    'cloud.fe': 'Frontend',
    'cloud.be': 'Backend',
    'cloud.db': 'Database',
    'cloud.connections': 'connections',
    'cloud.resources': 'resources',
    'cloud.healthy': 'Healthy / Live',
    'cloud.building': 'Building',
    'cloud.failed': 'Failed / Offline',
    'cloud.searchPlaceholder': 'Search projects or services...',
    'cloud.noResources': 'No cloud resources found',
    'cloud.noResourcesDesc': 'Add a provider connection to see projects, deployments, and database status here.',
    'cloud.addFirst': 'Add your first connection',
    'cloud.noMatch': 'Try a different search or layer filter.',
    'cloud.lastUpdated': 'Updated',
    'cloud.region': 'Region',
    'cloud.branch': 'Branch',
    'cloud.commit': 'Commit',
    'cloud.testConnection': 'Test Connection',
    'cloud.healthCheck': 'Health Check',
    'cloud.redeploy': 'Redeploy',
    'cloud.edit': 'Edit',
    'cloud.deleteConnection': 'Delete Connection',
    'cloud.confirmDeleteTitle': 'Delete cloud connection?',
    'cloud.confirmDeleteDescription': 'This removes the saved connection and its encrypted token from this local database.',
    'cloud.confirmRedeployTitle': 'Trigger a new deployment?',
    'cloud.confirmRedeployDescription': 'A deployment will be triggered on the selected cloud provider.',
    'cloud.connection': 'Connection',
    'cloud.name': 'Connection name',
    'cloud.provider': 'Provider',
    'cloud.layer': 'Service group',
    'cloud.apiBaseUrl': 'API base URL',
    'cloud.projectRef': 'Project Ref',
    'cloud.projectRefPlaceholder': 'abcdefghijklmnopqrst',
    'cloud.teamId': 'Team ID',
    'cloud.teamIdPlaceholder': 'team_...',
    'cloud.token': 'API token / key',
    'cloud.getTokenLink': 'Get API key',
    'cloud.tokenKeep': 'Leave empty to keep the current token.',
    'cloud.healthUrl': 'Health check URL',
    'cloud.optional': 'Optional',
    'cloud.showToken': 'Show token',
    'cloud.hideToken': 'Hide token',
    'cloud.test': 'Test Connection',
    'cloud.saving': 'Saving...',
    'cloud.saveConnection': 'Save Connection',
    'cloud.addTitle': 'Add Cloud Connection',
    'cloud.editTitle': 'Edit Cloud Connection',
    'cloud.tokenHelpVercel': 'Create a token in Vercel Account Settings → Tokens.',
    'cloud.tokenHelpRender': 'Create an API key in Render Account Settings → API Keys.',
    'cloud.tokenHelpNeon': 'Create an API key in Neon Account Settings → API Keys.',
    'cloud.tokenHelpSupabase': 'Use a Supabase personal access token, or a project URL with its anon/service key.',
    'cloud.testPassed': 'Connection test passed',
    'cloud.testFailed': 'Connection test failed',
    'cloud.connectionSaved': 'Cloud connection saved',
    'cloud.saveFailed': 'Failed to save cloud connection',
    'cloud.actionFailed': 'Cloud action failed',
    'cloud.connectionDeleted': 'Cloud connection deleted',
    'cloud.redeployStarted': 'Redeploy triggered',
    'cloud.healthPassed': 'Health check passed',
    'cloud.statusUnknown': 'Unknown',
    'cloud.emptyConnections': 'No cloud connections configured',
    'cloud.connectionsTitle': 'Saved connections',
    'cloud.resourceLoadFailed': 'Failed to load cloud resources',

    // Docker
    'docker.containers': 'Containers',
    'docker.images': 'Images',
    'docker.volumes': 'Volumes',
    'docker.hub': 'Docker Hub',

    // Settings
    'settings.language': 'Interface Language',
    'settings.languageDesc': 'Switch display language between English and Vietnamese.',
    'backup.title': 'Backup & Migration (Excel)',
    'backup.desc': 'Export your connections to an .xlsx workbook and import them on another personal machine.',
    'backup.scopeLabel': 'Export Scope',
    'backup.scopeServers': 'Servers & VMs (SSH)',
    'backup.scopeCicd': 'Jenkins & Deploy Monitors',
    'backup.scopeArgocd': 'ArgoCD Connections',
    'backup.scopeCloud': 'Cloud Apps (Vercel / Render / Neon / Supabase)',
    'backup.includeSecrets': 'Include decrypted passwords & API tokens (recommended when moving to a new machine)',
    'backup.secretsWarning': 'Keep the exported .xlsx file private if credentials are included.',
    'backup.exportBtn': 'Export Excel (.xlsx)',
    'backup.exporting': 'Exporting...',
    'backup.importTitle': 'Import from Excel (.xlsx)',
    'backup.overwrite': 'Overwrite existing connections with the same name',
    'backup.importBtn': 'Import Excel',
    'backup.importing': 'Importing...',
    'backup.selectFile': 'Choose an .xlsx file first.',
    // Auth
    'auth.subtitle': 'Multi-user infrastructure console',
    'auth.loginTab': 'Sign In',
    'auth.registerTab': 'Create Account',
    'auth.loginTitle': 'Sign in to your workspace',
    'auth.registerTitle': 'Create an isolated workspace',
    'auth.username': 'Username',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.loginBtn': 'Sign In',
    'auth.registerBtn': 'Create Account',
    'auth.demoBtn': 'Quick Demo Login (admin / admin123)',
    'auth.logout': 'Sign out',
  },
  vi: {
    // Sidebar & Navigation
    'nav.overview': 'Tổng quan',
    'nav.dcdrTopology': 'Mô hình DC–DR',
    'nav.servers': 'Máy chủ',
    'nav.services': 'Dịch vụ VM',
    'nav.cicd': 'CI/CD & Deploy',
    'nav.cloudApps': 'Cloud Apps',
    'nav.monitoring': 'Giám sát',
    'nav.portalAnalytics': 'Hành vi Portal',
    'nav.argocd': 'ArgoCD',
    'nav.docker': 'Docker',
    'nav.minioStorage': 'Kho MinIO (DC/DR)',
    'nav.webTerminal': 'Terminal Bastion',
    'nav.logs': 'Nhật ký',
    'nav.logsViewer': 'Nhật ký Hệ thống',
    'nav.settings': 'Cài đặt',
    'brand.subtitle': 'bảng điều khiển',

    // TopBar Page Titles
    'title.overview': 'Tổng quan hệ thống',
    'title.dcdrTopology': 'Mô hình DC–DR & Diễn tập thực tế',
    'title.servers': 'Quản lý máy chủ',
    'title.services': 'Dịch vụ VM & Nhật ký',
    'title.cicd': 'CI/CD & Theo dõi Deploy',
    'title.cloudApps': 'Quản lý Cloud Apps',
    'title.monitoring': 'Giám sát máy chủ',
    'title.argocd': 'ArgoCD GitOps',
    'title.docker': 'Quản lý Docker',
    'title.minioStorage': 'Kho lưu trữ MinIO (DC / DR)',
    'title.webTerminal': 'Bastion Web Terminal (13 máy)',
    'title.logs': 'Xem Nhật ký',
    'title.audit': 'Lịch sử thao tác',
    'title.settings': 'Cài đặt & Tích hợp',

    // TopBar Status
    'status.backend': 'Backend',
    'status.docker': 'Docker',
    'status.live': 'Hoạt động',
    'status.offline': 'Tắt',
    'alert.serverOfflineTitle': 'Mất kết nối máy chủ',
    'alert.serverOnlineTitle': 'Máy chủ đã kết nối lại',
    'overview.loadMonitorTitle': 'Biểu đồ Tải, Tương tác',
    'overview.loadMonitorSub': '',
    'overview.activeConnections': 'Số kết nối (TCP)',
    'overview.loadAvg1m': 'Load Avg (1m)',
    'overview.interactions1m': 'Số tương tác / Gọi API (1p)',
    'overview.rootClusterTitle': 'Trạng thái Máy chủ gốc',
    'overview.rootClusterSub': 'Kiểm tra mỗi 6 giây',
    'overview.onlineCount': 'đang hoạt động',
    'overview.hide': 'Ẩn',
    'overview.show': 'Hiện',
    'status.checking': 'Đang kiểm tra',

    // Common Actions
    'common.refresh': 'Làm mới',
    'common.refreshCurrentPage': 'Làm mới trạng thái và dữ liệu trang hiện tại',
    'common.search': 'Tìm kiếm',
    'common.save': 'Lưu',
    'common.cancel': 'Hủy',
    'common.delete': 'Xóa',
    'common.test': 'Kiểm tra',
    'common.switch': 'Chuyển',
    'common.active': 'Đang chọn',
    'common.selected': 'Đã chọn',

    // Overview
    'overview.cpu': 'Sử dụng CPU',
    'overview.memory': 'Bộ nhớ RAM',
    'overview.disk': 'Dung lượng ổ đĩa',
    'overview.network': 'Lưu lượng mạng',
    'overview.host': 'Thông tin máy chủ',
    'overview.volumes': 'Phân vùng ổ đĩa',
    'overview.dockerSummary': 'Docker Engine',
    'overview.integrations': 'Tích hợp',
    'overview.customChecks': 'Kiểm tra tùy biến',

    // Monitoring
    'monitoring.subtitle': 'Theo dõi CPU, RAM, ổ đĩa và lưu lượng mạng theo thời gian thực trên máy chủ đang chọn.',
    'monitoring.server': 'Máy chủ',
    'monitoring.timeRange': 'Khoảng lịch sử metric',
    'monitoring.samples': 'mẫu',
    'monitoring.pauseLive': 'Tạm dừng live',
    'monitoring.resumeLive': 'Tiếp tục live',
    'monitoring.currentValue': 'Giá trị hiện tại',
    'monitoring.waiting': 'Đang chờ mẫu đầu tiên',
    'monitoring.resourceUsage': 'Tài nguyên theo thời gian',
    'monitoring.live': 'Đang nhận dữ liệu trực tiếp',
    'monitoring.reconnecting': 'Đang kết nối lại',
    'monitoring.connecting': 'Đang kết nối luồng metrics',
    'monitoring.loading': 'Đang tải lịch sử metric...',
    'monitoring.noServer': 'Chọn hoặc thêm máy chủ để xem metrics.',
    'monitoring.loadFailed': 'Không thể tải metrics máy chủ',
    'monitoring.received': 'Nhận',
    'monitoring.sent': 'Gửi',
    'monitoring.retentionNote': 'Lịch sử được giữ trong bộ nhớ backend và giới hạn theo cấu hình số mẫu metrics.',
    'monitoring.updatedAt': 'Mẫu gần nhất',

    // Servers
    'servers.add': 'Thêm máy chủ SSH',
    'servers.discover': 'Quét VM',
    'servers.servicesLogs': 'Dịch vụ & Log',
    'servers.localWorkstation': 'Máy cục bộ',
    'servers.remoteSection': 'Máy chủ SSH & VM từ xa',

    // VM Services
    'services.title': 'Dịch vụ Hệ thống',
    'services.hideSystem': 'Ẩn service hệ thống',
    'services.streamLive': 'Xem trực tiếp',
    'services.restart': 'Khởi động lại',
    'services.tailFile': 'Đọc file log',
    'services.targetVm': 'Máy chủ / VM:',

    // CI/CD
    'cicd.addJenkins': 'Thêm Jenkins',
    'cicd.addMonitor': 'Thêm theo dõi Deploy',
    'cicd.monitorsTitle': 'Theo dõi Deploy',
    'cicd.autoRefresh': 'Tự động cập nhật',
    'cicd.verifyAll': 'Kiểm tra tất cả',
    'cicd.verify': 'Kiểm tra',
    'cicd.build': 'Build',
    'cicd.buildNow': 'Build Ngay',
    'cicd.console': 'Console',
    'cicd.jobsTitle': 'Máy chủ Jenkins & Jobs',

    // Cloud Apps
    'cloud.subtitle': 'Theo dõi tập trung các dịch vụ frontend, backend và database trên những nền tảng cloud.',
    'cloud.addConnection': 'Thêm kết nối',
    'cloud.refreshAll': 'Làm mới tất cả',
    'cloud.autoRefresh': 'Tự động (30 giây)',
    'cloud.all': 'Tất cả',
    'cloud.filterLayer': 'Lọc theo nhóm dịch vụ',
    'cloud.filterProvider': 'Lọc theo nhà cung cấp',
    'cloud.filterStatus': 'Lọc theo trạng thái',
    'cloud.status': 'Trạng thái',
    'cloud.fe': 'Frontend',
    'cloud.be': 'Backend',
    'cloud.db': 'Cơ sở dữ liệu',
    'cloud.connections': 'kết nối',
    'cloud.resources': 'tài nguyên',
    'cloud.healthy': 'Khỏe mạnh / Live',
    'cloud.building': 'Đang build',
    'cloud.failed': 'Lỗi / Ngoại tuyến',
    'cloud.searchPlaceholder': 'Tìm project hoặc service...',
    'cloud.noResources': 'Không tìm thấy tài nguyên cloud',
    'cloud.noResourcesDesc': 'Thêm kết nối để xem project, deployment và trạng thái database tại đây.',
    'cloud.addFirst': 'Thêm kết nối đầu tiên',
    'cloud.noMatch': 'Thử từ khóa hoặc bộ lọc nhóm khác.',
    'cloud.lastUpdated': 'Cập nhật',
    'cloud.region': 'Khu vực',
    'cloud.branch': 'Nhánh',
    'cloud.commit': 'Commit',
    'cloud.testConnection': 'Kiểm tra kết nối',
    'cloud.healthCheck': 'Kiểm tra sức khỏe',
    'cloud.redeploy': 'Deploy lại',
    'cloud.edit': 'Sửa',
    'cloud.deleteConnection': 'Xóa kết nối',
    'cloud.confirmDeleteTitle': 'Xóa kết nối cloud?',
    'cloud.confirmDeleteDescription': 'Kết nối và token đã mã hóa sẽ bị xóa khỏi cơ sở dữ liệu cục bộ.',
    'cloud.confirmRedeployTitle': 'Kích hoạt deployment mới?',
    'cloud.confirmRedeployDescription': 'Một deployment mới sẽ được kích hoạt trên nền tảng cloud đã chọn.',
    'cloud.connection': 'Kết nối',
    'cloud.name': 'Tên kết nối',
    'cloud.provider': 'Nhà cung cấp',
    'cloud.layer': 'Nhóm dịch vụ',
    'cloud.apiBaseUrl': 'API base URL',
    'cloud.projectRef': 'Project Ref',
    'cloud.projectRefPlaceholder': 'abcdefghijklmnopqrst',
    'cloud.teamId': 'Team ID',
    'cloud.teamIdPlaceholder': 'team_...',
    'cloud.token': 'API token / key',
    'cloud.getTokenLink': 'Lấy API key',
    'cloud.tokenKeep': 'Để trống để giữ token hiện tại.',
    'cloud.healthUrl': 'URL kiểm tra sức khỏe',
    'cloud.optional': 'Không bắt buộc',
    'cloud.showToken': 'Hiện token',
    'cloud.hideToken': 'Ẩn token',
    'cloud.test': 'Kiểm tra kết nối',
    'cloud.saving': 'Đang lưu...',
    'cloud.saveConnection': 'Lưu kết nối',
    'cloud.addTitle': 'Thêm kết nối Cloud',
    'cloud.editTitle': 'Sửa kết nối Cloud',
    'cloud.tokenHelpVercel': 'Tạo token tại Vercel Account Settings → Tokens.',
    'cloud.tokenHelpRender': 'Tạo API key tại Render Account Settings → API Keys.',
    'cloud.tokenHelpNeon': 'Tạo API key tại Neon Account Settings → API Keys.',
    'cloud.tokenHelpSupabase': 'Dùng personal access token hoặc URL project cùng anon/service key.',
    'cloud.testPassed': 'Kiểm tra kết nối thành công',
    'cloud.testFailed': 'Kiểm tra kết nối thất bại',
    'cloud.connectionSaved': 'Đã lưu kết nối Cloud',
    'cloud.saveFailed': 'Không thể lưu kết nối Cloud',
    'cloud.actionFailed': 'Thao tác Cloud thất bại',
    'cloud.connectionDeleted': 'Đã xóa kết nối Cloud',
    'cloud.redeployStarted': 'Đã kích hoạt redeploy',
    'cloud.healthPassed': 'Kiểm tra sức khỏe thành công',
    'cloud.statusUnknown': 'Không xác định',
    'cloud.emptyConnections': 'Chưa cấu hình kết nối cloud',
    'cloud.connectionsTitle': 'Kết nối đã lưu',
    'cloud.resourceLoadFailed': 'Không thể tải tài nguyên cloud',

    // Docker
    'docker.containers': 'Containers',
    'docker.images': 'Images',
    'docker.volumes': 'Volumes',
    'docker.hub': 'Docker Hub',

    // Settings
    'settings.language': 'Ngôn ngữ giao diện',
    'settings.languageDesc': 'Chuyển đổi ngôn ngữ hiển thị giữa Tiếng Việt và English.',
    'backup.title': 'Sao lưu & Chuyển máy (Excel)',
    'backup.desc': 'Xuất cấu hình kết nối ra file .xlsx để nhập lại trên máy cá nhân khác.',
    'backup.scopeLabel': 'Phạm vi xuất Excel',
    'backup.scopeServers': 'Servers & VMs (SSH)',
    'backup.scopeCicd': 'Jenkins & Deploy Monitors',
    'backup.scopeArgocd': 'ArgoCD Connections',
    'backup.scopeCloud': 'Cloud Apps (Vercel / Render / Neon / Supabase)',
    'backup.includeSecrets': 'Xuất kèm mật khẩu & API token đã giải mã (để sang máy khác kết nối luôn)',
    'backup.secretsWarning': 'Hãy bảo mật file .xlsx nếu có xuất kèm mật khẩu/token.',
    'backup.exportBtn': 'Xuất Excel (.xlsx)',
    'backup.exporting': 'Đang xuất...',
    'backup.importTitle': 'Nhập từ file Excel (.xlsx)',
    'backup.overwrite': 'Ghi đè nếu trùng tên kết nối đã có',
    'backup.importBtn': 'Nhập Excel',
    'backup.importing': 'Đang nhập...',
    'backup.selectFile': 'Vui lòng chọn file .xlsx trước.',
    // Auth
    'auth.subtitle': 'Bảng điều khiển hạ tầng đa người dùng',
    'auth.loginTab': 'Đăng nhập',
    'auth.registerTab': 'Đăng ký',
    'auth.loginTitle': 'Đăng nhập vào không gian của bạn',
    'auth.registerTitle': 'Tạo tài khoản độc lập mới',
    'auth.username': 'Tên đăng nhập',
    'auth.email': 'Email',
    'auth.password': 'Mật khẩu',
    'auth.loginBtn': 'Đăng nhập',
    'auth.registerBtn': 'Tạo tài khoản',
    'auth.demoBtn': 'Đăng nhập nhanh tài khoản mẫu (admin / admin123)',
    'auth.logout': 'Đăng xuất',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => undefined,
  toggleLang: () => undefined,
  t: (key) => TRANSLATIONS.en[key],
});

function readStoredLang(): AppLanguage {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<AppLanguage>(() => readStoredLang());

  const setLang = React.useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleLang = React.useCallback(() => {
    setLang(lang === 'vi' ? 'en' : 'vi');
  }, [lang, setLang]);

  const t = React.useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key],
    [lang],
  );

  const value = React.useMemo<LanguageContextValue>(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return React.useContext(LanguageContext);
}
