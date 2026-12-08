export type ValanceLocale = 'zh-CN' | 'zh-TW' | 'en' | 'ja';
export type LocalePreference = 'system' | ValanceLocale;
export interface VlLocaleMessages {
    localeNames: {
        system: string;
        'zh-CN': string;
        'zh-TW': string;
        en: string;
        ja: string;
    };
    common: {
        close: string;
        clear: string;
        confirm: string;
        ok: string;
        cancel: string;
        done: string;
        now: string;
        today: string;
    };
    alert: {
        closeLabel: string;
    };
    colorSwatch: {
        copied: (val: string, hex: string) => string;
    };
    lineChart: {
        emptyText: string;
        legendTip: string;
    };
    timeline: {
        emptyText: string;
        allGroup: string;
    };
    calendar: {
        ariaLabel: string;
        prevYear: string;
        prevMonth: string;
        nextMonth: string;
        nextYear: string;
        formatYearMonth: (year: number, month: number) => string;
        weekdaysMon: [string, string, string, string, string, string, string];
        weekdaysSun: [string, string, string, string, string, string, string];
        months: [string, string, string, string, string, string, string, string, string, string, string, string];
        unselected: string;
    };
    datePicker: {
        placeholder: string;
        clearLabel: string;
        selectDate: string;
    };
    dateTimePicker: {
        placeholder: string;
        selectDateTime: string;
    };
    timePicker: {
        placeholder: string;
        selectTime: string;
        selectHour: string;
        selectMinute: string;
        dialHourAria: string;
        dialMinuteAria: string;
        hourLabel: string;
        minuteLabel: string;
        switchToInput: string;
        switchToDial: string;
    };
    fileDropzone: {
        title: string;
        subtitle: string;
        removeFile: string;
    };
    palettePicker: {
        standardTitle: string;
        standardMeta: string;
        lightPaperBgTitle: string;
        monetTitle: string;
        monetActive: string;
        enableMonet: string;
        pickSeedTitle: string;
        pickSeedAria: string;
        seedLabel: string;
        seedHexAria: string;
        useSeedTitle: (hex: string) => string;
        harmonyLabel: string;
        primaryChip: (hex: string) => string;
        secondaryChip: (hex: string) => string;
        surfaceChip: (hex: string) => string;
        prideTitle: string;
        prideMeta: (count: number) => string;
        harmonies: Record<'counterpoint' | 'botanical' | 'prism', {
            label: string;
            hint: string;
        }>;
        palettes: Record<string, {
            name: string;
            subtitle: string;
        }>;
    };
    radioGroup: {
        ariaLabel: string;
    };
    segmentedControl: {
        ariaLabel: string;
    };
    select: {
        placeholder: string;
        searchPlaceholder: string;
        emptyText: string;
        filterAria: string;
    };
    stepper: {
        decTitle: (label: string) => string;
        incTitle: (label: string) => string;
    };
    tagInput: {
        placeholder: string;
        maxItems: (max: number) => string;
        addTagAria: string;
    };
    tag: {
        removeAria: string;
    };
    pullRefresh: {
        pullLabel: string;
        releaseLabel: string;
        refreshingLabel: string;
    };
    pushDrawer: {
        leftAriaLabel: string;
        rightAriaLabel: string;
    };
    snapPager: {
        ariaLabel: string;
    };
    splitPane: {
        leftSashTitle: string;
        rightSashTitle: string;
    };
    nav: {
        activityBarAria: string;
        backTopAria: string;
        bottomDockAria: string;
        breadcrumbsAria: string;
        navRailAria: string;
        paginationAria: string;
        prevPage: string;
        nextPage: string;
        sideNavAria: string;
        tabBarEmpty: string;
        tabBarAria: string;
        closeTabTitle: string;
        tabsAria: string;
        titleBarLeftTitle: string;
        titleBarRightTitle: string;
    };
    commandPalette: {
        placeholder: string;
        ariaLabel: string;
        toggleRegexTitle: string;
        regexSyntaxError: string;
        regexErrorPrefix: string;
        emptyText: string;
        navHint: string;
        selectHint: string;
        closeHint: string;
    };
    dockSheet: {
        defaultTitle: string;
        ariaLabel: string;
        expandTitle: string;
        fullTitle: string;
        collapseTitle: string;
        expandPill: string;
        fullPill: string;
        collapsePill: string;
        bottomNavAria: string;
    };
    sheet: {
        toHalfAria: string;
        toFullAria: string;
        halfLabel: string;
        fullLabel: string;
    };
    iconGroups: Record<'navigation' | 'files' | 'actions' | 'status' | 'domain', string>;
    shapes: Record<string, string>;
}
export declare const VL_MESSAGES: Record<ValanceLocale, VlLocaleMessages>;
