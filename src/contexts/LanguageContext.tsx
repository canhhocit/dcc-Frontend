import * as React from 'react';

export type AppLanguage = 'en' | 'vi';

const LANG_STORAGE_KEY = 'dcc.lang';

const TRANSLATIONS = {
  en: {
    // Sidebar & Navigation
    'nav.overview': 'Overview',
    'nav.servers': 'Servers',
    'nav.services': 'VM Services',
    'nav.cicd': 'CI/CD & Deploy',
    'nav.argocd': 'ArgoCD',
    'nav.docker': 'Docker',
    'nav.logs': 'Logs',
    'nav.settings': 'Settings',
    'brand.subtitle': 'local console',

    // TopBar Page Titles
    'title.overview': 'System Overview',
    'title.servers': 'Servers',
    'title.services': 'VM Services & Journalctl',
    'title.cicd': 'CI/CD & Deploy Monitors',
    'title.argocd': 'ArgoCD GitOps',
    'title.docker': 'Docker Management',
    'title.logs': 'Log Viewer',
    'title.audit': 'Audit History',
    'title.settings': 'Settings & Integrations',

    // TopBar Status
    'status.backend': 'Backend',
    'status.docker': 'Docker',
    'status.live': 'Live',
    'status.offline': 'Offline',
    'status.checking': 'Checking',

    // Common Actions
    'common.refresh': 'Refresh',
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

    // Docker
    'docker.containers': 'Containers',
    'docker.images': 'Images',
    'docker.volumes': 'Volumes',
    'docker.hub': 'Docker Hub',

    // Settings
    'settings.language': 'Interface Language',
    'settings.languageDesc': 'Switch display language between English and Vietnamese.',
  },
  vi: {
    // Sidebar & Navigation
    'nav.overview': 'Tổng quan',
    'nav.servers': 'Máy chủ',
    'nav.services': 'Dịch vụ VM',
    'nav.cicd': 'CI/CD & Deploy',
    'nav.argocd': 'ArgoCD',
    'nav.docker': 'Docker',
    'nav.logs': 'Nhật ký',
    'nav.settings': 'Cài đặt',
    'brand.subtitle': 'bảng điều khiển',

    // TopBar Page Titles
    'title.overview': 'Tổng quan hệ thống',
    'title.servers': 'Quản lý máy chủ',
    'title.services': 'Dịch vụ VM & Nhật ký',
    'title.cicd': 'CI/CD & Theo dõi Deploy',
    'title.argocd': 'ArgoCD GitOps',
    'title.docker': 'Quản lý Docker',
    'title.logs': 'Xem Nhật ký',
    'title.audit': 'Lịch sử thao tác',
    'title.settings': 'Cài đặt & Tích hợp',

    // TopBar Status
    'status.backend': 'Backend',
    'status.docker': 'Docker',
    'status.live': 'Hoạt động',
    'status.offline': 'Tắt',
    'status.checking': 'Đang kiểm tra',

    // Common Actions
    'common.refresh': 'Làm mới',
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

    // Servers
    'servers.add': 'Thêm máy chủ SSH',
    'servers.discover': 'Quét VM',
    'servers.servicesLogs': 'Dịch vụ & Log',
    'servers.localWorkstation': 'Máy cục bộ',
    'servers.remoteSection': 'Máy chủ SSH & VM từ xa',

    // VM Services
    'services.title': 'Dịch vụ Systemd',
    'services.hideSystem': 'Ẩn service hệ thống',
    'services.streamLive': 'Xem trực tiếp',
    'services.restart': 'Khởi động lại',
    'services.tailFile': 'Đọc file log',
    'services.targetVm': 'Máy chủ / VM:',

    // CI/CD
    'cicd.addJenkins': 'Thêm Jenkins',
    'cicd.addMonitor': 'Thêm theo dõi Deploy',
    'cicd.monitorsTitle': 'Theo dõi Deploy & Sức khỏe',
    'cicd.autoRefresh': 'Tự động cập nhật',
    'cicd.verifyAll': 'Kiểm tra tất cả',
    'cicd.verify': 'Kiểm tra',
    'cicd.build': 'Build',
    'cicd.buildNow': 'Build Ngay',
    'cicd.console': 'Console',
    'cicd.jobsTitle': 'Máy chủ Jenkins & Jobs',

    // Docker
    'docker.containers': 'Containers',
    'docker.images': 'Images',
    'docker.volumes': 'Volumes',
    'docker.hub': 'Docker Hub',

    // Settings
    'settings.language': 'Ngôn ngữ giao diện',
    'settings.languageDesc': 'Chuyển đổi ngôn ngữ hiển thị giữa Tiếng Việt và English.',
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
