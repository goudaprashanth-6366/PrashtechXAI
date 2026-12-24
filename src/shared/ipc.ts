// Single source of truth for IPC channel names. Importing these in both main
// and preload keeps the contract impossible to typo apart.
export const IPC = {
  system: { getStatus: 'system:getStatus' },
  providers: {
    list: 'providers:list',
    listModels: 'providers:listModels',
    test: 'providers:test'
  },
  credentials: {
    save: 'credentials:save',
    remove: 'credentials:remove',
    status: 'credentials:status',
    encryptionAvailable: 'credentials:encryptionAvailable'
  },
  ai: {
    generate: 'ai:generate',
    cancel: 'ai:cancel',
    stream: 'ai:stream' // main -> renderer push
  },
  sessions: {
    list: 'sessions:list',
    create: 'sessions:create',
    rename: 'sessions:rename',
    remove: 'sessions:remove',
    messages: 'sessions:messages',
    addMessage: 'sessions:addMessage',
    clearAll: 'sessions:clearAll',
    export: 'sessions:export'
  },
  usage: { snapshot: 'usage:snapshot', reset: 'usage:reset' },
  privacy: { state: 'privacy:state', setEnabled: 'privacy:setEnabled', verify: 'privacy:verify' },
  knowledge: {
    list: 'knowledge:list',
    add: 'knowledge:add',
    rename: 'knowledge:rename',
    remove: 'knowledge:remove',
    search: 'knowledge:search'
  },
  settings: { get: 'settings:get', update: 'settings:update', checkShortcuts: 'settings:checkShortcuts' },
  resume: {
    list: 'resume:list',
    get: 'resume:get',
    save: 'resume:save',
    remove: 'resume:remove',
    setActive: 'resume:setActive',
    getActive: 'resume:getActive'
  },
  projects: {
    list: 'projects:list',
    save: 'projects:save',
    remove: 'projects:remove'
  },
  copilot: {
    getSettings: 'copilot:getSettings',
    updateSettings: 'copilot:updateSettings',
    pushToOverlay: 'copilot:pushToOverlay'
  },
  overlay: { toggle: 'overlay:toggle', setOpacity: 'overlay:setOpacity', moveNextDisplay: 'overlay:moveNextDisplay' },
  shell: { openExternal: 'shell:openExternal' },
  events: { shortcut: 'events:shortcut', navigate: 'events:navigate', overlayAnswer: 'events:overlayAnswer' }
} as const
