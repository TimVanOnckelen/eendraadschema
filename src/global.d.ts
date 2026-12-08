import { Session } from "./Session";
import { MultiLevelStorage } from "./storage/MultiLevelStorage";
import { importExportUsingFileAPI } from "./importExport/importExport";
import { Hierarchical_List } from "./Hierarchical_List";
import { AutoSaver } from "./importExport/AutoSaver";
import type { AppView } from "./AppContext";

declare global {
  interface ImportMetaEnv {
    readonly VITE_GOOGLE_CLIENT_ID?: string;
    readonly VITE_OPERATOR_NAME?: string;
    readonly VITE_OPERATOR_EMAIL?: string;
    readonly VITE_OPERATOR_ADDRESS?: string;
    readonly VITE_OPERATOR_VAT?: string;
    readonly VITE_SPONSOR_NAME?: string;
    readonly VITE_SPONSOR_URL?: string;
    readonly VITE_SPONSOR_TEXT?: string;
    readonly VITE_SPONSOR_CTA?: string;
    readonly VITE_SPONSOR_LOGO?: string;
    readonly VITE_SPONSOR_PLACES?: string;
    readonly VITE_SPONSOR_INVITE?: string;
    readonly VITE_DONATE_URL?: string;
    readonly VITE_CLOUDFLARE?: string;
    readonly VITE_CLOUDFLARE_ANALYTICS?: string;
    readonly VITE_DONATE_LABEL?: string;
    readonly VITE_SHOP_NAME?: string;
    readonly VITE_SHOP_SEARCH_URL?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }

  interface GlobalThis {
    session: Session;
    appDocStorage: MultiLevelStorage<any>;
    undostruct: any;
    structure: Hierarchical_List;
    replaceStructure?: (structure: Hierarchical_List) => void;
    currentReactView?: AppView;
    autoSaver: AutoSaver;
    CONFIGPAGE_LEFT: string;
    CONFIGPAGE_RIGHT: string;
    SITPLANVIEW_SELECT_PADDING: number;
    SITPLANVIEW_ZOOMINTERVAL: { MIN: number; MAX: number };
    SITPLANVIEW_DEFAULT_SCALE: number;
    fileAPIobj: importExportUsingFileAPI;
    CONFIGPRINTPAGE: string;
    EXAMPLE0: string;
    EXAMPLE1: string;
    EXAMPLE_DEFAULT: string;
    loadFromText: () => void;
    HLRedrawTree: () => void;
    HLRedrawTreeSVG: () => void;
    HLDisplayPage: () => void;
    HLCollapseExpand: (my_id: number, state?: Boolean) => void;
    HLDelete: (my_id: number) => void;
    HLAdd: () => void;
    HLInsertBefore: (my_id: number) => void;
    HLInsertAfter: (my_id: number) => void;
    HLMoveDown: (my_id: number) => void;
    HLMoveUp: (my_id: number) => void;
    HLClone: (my_id: number) => void;
    HLInsertChild: (my_id: number) => void;
    HL_editmode: () => void;
    HLExpand: (my_id: number) => void;
    HLRedrawTreeHTML: () => void;
    HL_changeparent: (my_id: number) => void;
    HL_cancelFilename: () => void;
    HL_changeFilename: () => void;
    HL_enterSettings: () => void;
    HLRedrawTreeHTMLLight: () => void;
    changeAddressParams: () => void;
    toggleAppView: (type: "2col" | "config" | "draw") => void;
    load_example: (nr: number) => void;
    undoClicked: () => void;
    redoClicked: () => void;
    read_settings: () => void;
    dosvgdownload: () => void;
    displayButtonPrintToPdf: () => void;
    handleButtonPrintToPdf: () => void;
    propUpload: (text: string) => void;
    loadFileFromText: () => void;
    forceUndoStore: () => void;
    toggleDetails: (elementId: number) => void;
    // Legacy navigation functions (now handled by React)
    showFilePage: () => void;
    showSituationPlanPage: () => void;
    printsvg: () => void;
    showDocumentationPage: () => void;
    openContactForm: () => void;
    loadClicked: () => Promise<void>;
    importToAppendClicked: () => void;
    exportjson: (
      saveAs?: boolean,
      format?: "eds" | "json"
    ) => void;
  }
}

export {};
