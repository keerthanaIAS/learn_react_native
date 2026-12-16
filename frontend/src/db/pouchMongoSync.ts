import NetInfo from '@react-native-community/netinfo';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PouchDB from 'pouchdb-core';
import Constants from 'expo-constants';

// Self-contained PouchDB adapter backed directly by @react-native-async-storage/async-storage
// Avoids levelup/assert Node crashes and pouchdb-adapter-asyncstorage multiGet bugs
function ReactNativeAsyncStorageAdapter(this: any, opts: any, callback: any) {
    const dbName = opts.name || 'forms_db';
    const metaKey = `__pouch_meta_${dbName}`;
    const docPrefix = `__pouch_doc_${dbName}_`;

    const loadMeta = async (): Promise<Record<string, any>> => {
        const raw = await AsyncStorage.getItem(metaKey);
        return raw ? JSON.parse(raw) : { doc_count: 0, update_seq: 0, revs: {} };
    };

    const saveMeta = async (meta: Record<string, any>) => {
        await AsyncStorage.setItem(metaKey, JSON.stringify(meta));
    };

    this._remote = false;

    this.type = () => 'rn-asyncstorage';

    this._id = (cb: any) => cb(null, dbName);

    this._info = (cb: any) => {
        loadMeta()
            .then((meta) =>
                cb(null, {
                    db_name: dbName,
                    doc_count: meta.doc_count || 0,
                    update_seq: meta.update_seq || 0,
                })
            )
            .catch((err) => cb(err));
    };

    this._get = (id: string, opts: any, cb: any) => {
        AsyncStorage.getItem(`${docPrefix}${id}`)
            .then((raw) => {
                if (!raw) {
                    const err: any = new Error('missing');
                    err.status = 404;
                    err.name = 'not_found';
                    return cb(err);
                }
                const doc = JSON.parse(raw);
                const [seqStr, revHash] = String(doc._rev || '1-init').split('-');
                const _revisions = doc._revisions || {
                    start: Number(seqStr) || 1,
                    ids: [revHash || 'init'],
                };
                const fullDoc = { ...doc, _revisions };
                cb(null, {
                    doc: opts?.revs ? fullDoc : doc,
                    metadata: { id, rev: doc._rev, revs: _revisions },
                });
            })
            .catch((err) => cb(err));
    };

    this._bulkDocs = (req: any, _opts: any, cb: any) => {
        (async () => {
            const meta = await loadMeta();
            const results: any[] = [];

            for (const item of req.docs) {
                const id = item._id;
                const existingRaw = await AsyncStorage.getItem(`${docPrefix}${id}`);
                const existing = existingRaw ? JSON.parse(existingRaw) : null;

                const isNewEditsFalse =
                    req?.new_edits === false || _opts?.new_edits === false;

                if (!isNewEditsFalse && existing && item._rev && existing._rev !== item._rev) {
                    const conflict: any = new Error('Document update conflict');
                    conflict.status = 409;
                    conflict.name = 'conflict';
                    results.push(conflict);
                    continue;
                }

                const prevSeq = existing?._rev
                    ? Number(String(existing._rev).split('-')[0] || 0)
                    : 0;
                const nextSeq = prevSeq + 1;
                const newHash = Math.random().toString(36).slice(2, 10);
                const nextRev = `${nextSeq}-${newHash}`;

                const prevIds: string[] = existing?._revisions?.ids
                    ? existing._revisions.ids
                    : existing?._rev
                        ? [String(existing._rev).split('-')[1] || 'init']
                        : [];

                const _revisions = {
                    start: nextSeq,
                    ids: [newHash, ...prevIds],
                };

                if (item._deleted) {
                    await AsyncStorage.removeItem(`${docPrefix}${id}`);
                    if (existing) meta.doc_count = Math.max(0, (meta.doc_count || 1) - 1);
                } else {
                    const savedDoc = {
                        ...item,
                        _id: id,
                        _rev: nextRev,
                        _revisions,
                    };
                    await AsyncStorage.setItem(`${docPrefix}${id}`, JSON.stringify(savedDoc));
                    if (!existing) meta.doc_count = (meta.doc_count || 0) + 1;
                }

                meta.update_seq = (meta.update_seq || 0) + 1;
                results.push({ ok: true, id, rev: nextRev });
            }

            await saveMeta(meta);
            cb(null, results);
        })().catch((err) => cb(err));
    };

    this._allDocs = (opts: any, cb: any) => {
        (async () => {
            const allKeys = await AsyncStorage.getAllKeys();
            const docKeys = allKeys.filter((k) => k.startsWith(docPrefix)).sort();
            const pairs = docKeys.length ? await AsyncStorage.multiGet(docKeys) : [];

            const rows = pairs
                .map(([, raw]) => (raw ? JSON.parse(raw) : null))
                .filter(Boolean)
                .map((doc: any) => ({
                    id: doc._id,
                    key: doc._id,
                    value: { rev: doc._rev },
                    ...(opts?.include_docs ? { doc } : {}),
                }));

            cb(null, {
                total_rows: rows.length,
                offset: 0,
                rows,
            });
        })().catch((err) => cb(err));
    };

    this._changes = () => ({ cancel: () => { } });
    this._close = (cb: any) => cb && cb();
    this._destroy = (cb: any) => {
        AsyncStorage.getAllKeys()
            .then((keys) => {
                const target = keys.filter(
                    (k) => k === metaKey || k.startsWith(docPrefix)
                );
                return target.length ? AsyncStorage.multiRemove(target) : undefined;
            })
            .then(() => cb && cb(null, { ok: true }))
            .catch((err) => cb && cb(err));
    };

    if (callback) {
        setTimeout(() => callback(null, this), 0);
    }
}

ReactNativeAsyncStorageAdapter.valid = () => true;

PouchDB.plugin(function (Pouch: any) {
    Pouch.adapter('rn-asyncstorage', ReactNativeAsyncStorageAdapter, true);
});

function getApiBaseUrl(): string {
    const hostUri =
        Constants.expoConfig?.hostUri ||
        (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
        (Constants as any).manifest?.debuggerHost;

    if (hostUri) {
        const lanIp = hostUri.split(':')[0];
        return `http://${lanIp}:3000/api/forms`;
    }

    return Platform.OS === 'android'
        ? 'http://10.0.2.2:3000/api/forms'
        : 'http://localhost:3000/api/forms';
}

export const FORMS_API_URL = getApiBaseUrl();
console.log('[Sync] Using FORMS_API_URL:', FORMS_API_URL);

export const localDB = new PouchDB('forms_db', {
    adapter: 'rn-asyncstorage',
});

export type PendingAction = 'create' | 'update' | 'delete' | null;

export type FormPayload = {
    name: string;
    email: string;
};

export type StoredFormRecord = {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    updatedAt?: string;
    synced: boolean;
    pendingAction?: PendingAction;
    deleted?: boolean;
};

export type SubmitFormResult = {
    success: boolean;
    record?: StoredFormRecord;
    savedTo?: 'mongodb' | 'pouchdb';
    error?: string;
};

let activeSyncPromise: Promise<number> | null = null;

function getHealthUrl(apiUrl: string): string {
    return apiUrl.endsWith('/api/forms')
        ? `${apiUrl.slice(0, -'/api/forms'.length)}/api/health`
        : apiUrl;
}

function generateClientId(): string {
    return `form_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function fetchWithTimeout(
    url: string,
    options: RequestInit = {},
    timeoutMs = 4000
): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        return await fetch(url, {
            ...options,
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timeoutId);
    }
}

export async function markFormSyncedLocally(id: string) {
    try {
        const res = await localDB.allDocs({ include_docs: true });
        const row = res.rows.find((r) => r.id === id);
        const doc = row?.doc as any;
        if (!doc) return;

        await localDB.bulkDocs(
            [
                {
                    ...doc,
                    synced: true,
                    pendingAction: null,
                    deleted: false,
                },
            ],
            { new_edits: false } as any
        );
    } catch (err) {
        console.log('[Sync] Failed to mark synced locally:', err);
    }
}

export async function removeFormLocally(id: string) {
    try {
        const res = await localDB.allDocs({ include_docs: true });
        const row = res.rows.find((r) => r.id === id);
        const doc = row?.doc as any;
        if (!doc) return;

        await localDB.bulkDocs(
            [
                {
                    ...doc,
                    _deleted: true,
                },
            ],
            { new_edits: false } as any
        );
    } catch (err) {
        console.log('[Sync] Failed to remove locally:', err);
    }
}

export async function checkBackendOnline(
    apiUrl: string = FORMS_API_URL
): Promise<boolean> {
    try {
        const response = await fetchWithTimeout(
            getHealthUrl(apiUrl),
            { method: 'GET', cache: 'no-store' },
            5000
        );
        return response.ok;
    } catch (err) {
        console.log('[Sync] Health check failed for', getHealthUrl(apiUrl), err);
        return false;
    }
}

export async function saveFormLocally(
    formData: FormPayload,
    meta?: {
        clientId?: string;
        createdAt?: string;
        updatedAt?: string;
        synced?: boolean;
        pendingAction?: PendingAction;
        deleted?: boolean;
    }
) {
    const _id = meta?.clientId || generateClientId();
    const createdAt = meta?.createdAt || new Date().toISOString();
    const synced = meta?.synced ?? false;

    const existingRes = await localDB.allDocs({ include_docs: true });
    const existingDoc = existingRes.rows.find((r) => r.id === _id)?.doc as any;

    return await localDB.bulkDocs(
        [
            {
                ...(existingDoc || {}),
                _id,
                name: formData.name,
                email: formData.email,
                synced,
                createdAt: existingDoc?.createdAt || createdAt,
                updatedAt: meta?.updatedAt || existingDoc?.updatedAt,
                pendingAction: meta?.pendingAction ?? (synced ? null : 'create'),
                deleted: meta?.deleted ?? false,
            },
        ],
        { new_edits: false } as any
    );
}

export async function getAllLocalForms() {
    try {
        const res = await localDB.allDocs({ include_docs: true });
        return res.rows
            .map((r) => r.doc as any)
            .filter((doc) => doc && !String(doc._id).startsWith('_design/'))
            .sort((a, b) =>
                String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
            );
    } catch {
        return [];
    }
}

export async function syncToBackendApi(
    apiUrl: string = FORMS_API_URL
): Promise<number> {
    if (activeSyncPromise) {
        return activeSyncPromise;
    }

    activeSyncPromise = (async () => {
        try {
            const online = await checkBackendOnline(apiUrl);
            if (!online) return 0;

            const all = await getAllLocalForms();
            const pending = all
                .filter((doc) => doc && doc.synced === false)
                .sort((a, b) =>
                    String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
                );

            let syncedCount = 0;
            for (const doc of pending) {
                try {
                    // 1. Sync Tombstone Delete -> DELETE /api/forms/:clientId
                    if (doc.deleted || doc.pendingAction === 'delete') {
                        const delRes = await fetchWithTimeout(
                            `${apiUrl}/${encodeURIComponent(doc._id)}`,
                            { method: 'DELETE' },
                            5000
                        );

                        if (!delRes.ok) {
                            console.log('[Sync] DELETE failed:', delRes.status);
                            break;
                        }

                        await removeFormLocally(doc._id);
                        console.log('[Sync] Deleted on server & purged tombstone:', doc._id);
                        syncedCount++;
                        continue;
                    }

                    // 2. Sync Offline Edit -> PUT /api/forms/:clientId
                    if (doc.pendingAction === 'update') {
                        const putRes = await fetchWithTimeout(
                            `${apiUrl}/${encodeURIComponent(doc._id)}`,
                            {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    name: doc.name,
                                    email: doc.email,
                                    updatedAt: doc.updatedAt || new Date().toISOString(),
                                }),
                            },
                            5000
                        );

                        if (!putRes.ok) {
                            console.log('[Sync] PUT failed:', putRes.status);
                            break;
                        }

                        await markFormSyncedLocally(doc._id);
                        console.log('[Sync] Synced offline edit in PouchDB:', doc._id);
                        syncedCount++;
                        continue;
                    }

                    // 3. Sync Offline Create -> POST /api/forms
                    const response = await fetchWithTimeout(
                        apiUrl,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                clientId: doc._id,
                                name: doc.name,
                                email: doc.email,
                                createdAt: doc.createdAt,
                            }),
                        },
                        5000
                    );

                    if (!response.ok) {
                        const errText = await response.text();
                        console.log('[Sync] POST /api/forms failed:', response.status, errText);
                        break;
                    }

                    await markFormSyncedLocally(doc._id);
                    console.log('[Sync] Marked synced in PouchDB:', doc._id);
                    syncedCount++;
                } catch (err) {
                    console.log('[Sync] Sync error:', err);
                    break;
                }
            }

            return syncedCount;
        } catch {
            return 0;
        } finally {
            activeSyncPromise = null;
        }
    })();

    return activeSyncPromise;
}

export async function submitFormSmart(
    formData: FormPayload,
    apiUrl: string = FORMS_API_URL
): Promise<SubmitFormResult> {
    const cleanData: FormPayload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
    };

    if (!cleanData.name) {
        return { success: false, error: 'Please enter your name.' };
    }

    const clientId = generateClientId();
    const createdAt = new Date().toISOString();

    try {
        const online = await checkBackendOnline(apiUrl);

        if (online) {
            await syncToBackendApi(apiUrl);

            try {
                const response = await fetchWithTimeout(
                    apiUrl,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            clientId,
                            name: cleanData.name,
                            email: cleanData.email,
                            createdAt,
                        }),
                    },
                    4000
                );

                if (response.ok) {
                    await saveFormLocally(cleanData, {
                        clientId,
                        createdAt,
                        synced: true,
                        pendingAction: null,
                    });

                    return {
                        success: true,
                        savedTo: 'mongodb',
                        record: {
                            id: clientId,
                            name: cleanData.name,
                            email: cleanData.email,
                            createdAt,
                            synced: true,
                            pendingAction: null,
                        },
                    };
                }
            } catch {
                // Fall through silently to PouchDB offline save
            }
        }

        await saveFormLocally(cleanData, {
            clientId,
            createdAt,
            synced: false,
            pendingAction: 'create',
        });

        return {
            success: true,
            savedTo: 'pouchdb',
            record: {
                id: clientId,
                name: cleanData.name,
                email: cleanData.email,
                createdAt,
                synced: false,
                pendingAction: 'create',
            },
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unable to save form.',
        };
    }
}

export async function updateFormSmart(
    id: string,
    formData: FormPayload,
    apiUrl: string = FORMS_API_URL
): Promise<SubmitFormResult> {
    const cleanData: FormPayload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
    };

    if (!cleanData.name) {
        return { success: false, error: 'Please enter your name.' };
    }

    const updatedAt = new Date().toISOString();
    const allLocal = await getAllLocalForms();
    const existing = allLocal.find((d) => d._id === id);
    const createdAt = existing?.createdAt || updatedAt;

    try {
        const online = await checkBackendOnline(apiUrl);

        if (online) {
            try {
                const response = await fetchWithTimeout(
                    `${apiUrl}/${encodeURIComponent(id)}`,
                    {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            name: cleanData.name,
                            email: cleanData.email,
                            updatedAt,
                        }),
                    },
                    4000
                );

                if (response.ok) {
                    await saveFormLocally(cleanData, {
                        clientId: id,
                        createdAt,
                        updatedAt,
                        synced: true,
                        pendingAction: null,
                        deleted: false,
                    });

                    return {
                        success: true,
                        savedTo: 'mongodb',
                        record: {
                            id,
                            name: cleanData.name,
                            email: cleanData.email,
                            createdAt,
                            updatedAt,
                            synced: true,
                            pendingAction: null,
                        },
                    };
                }
            } catch {
                // Fall through to offline edit save
            }
        }

        // Preserve 'create' if it has never reached MongoDB yet; otherwise mark 'update'
        const nextAction: PendingAction =
            existing?.pendingAction === 'create' && existing?.synced === false
                ? 'create'
                : 'update';

        await saveFormLocally(cleanData, {
            clientId: id,
            createdAt,
            updatedAt,
            synced: false,
            pendingAction: nextAction,
            deleted: false,
        });

        return {
            success: true,
            savedTo: 'pouchdb',
            record: {
                id,
                name: cleanData.name,
                email: cleanData.email,
                createdAt,
                updatedAt,
                synced: false,
                pendingAction: nextAction,
            },
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unable to update form.',
        };
    }
}

export async function deleteFormSmart(
    id: string,
    apiUrl: string = FORMS_API_URL
): Promise<{ success: boolean; deletedOnline: boolean }> {
    const allLocal = await getAllLocalForms();
    const existing = allLocal.find((d) => d._id === id);

    // If created offline and never synced to MongoDB yet, remove immediately
    if (existing?.pendingAction === 'create' && existing?.synced === false) {
        await removeFormLocally(id);
        return { success: true, deletedOnline: false };
    }

    const online = await checkBackendOnline(apiUrl);
    if (online) {
        try {
            const response = await fetchWithTimeout(
                `${apiUrl}/${encodeURIComponent(id)}`,
                { method: 'DELETE' },
                4000
            );

            if (response.ok) {
                await removeFormLocally(id);
                return { success: true, deletedOnline: true };
            }
        } catch {
            // Fall through to tombstone if network fails mid-flight
        }
    }

    // Save soft-delete tombstone locally so UI hides it now & sync deletes from MongoDB later
    await saveFormLocally(
        {
            name: existing?.name || '',
            email: existing?.email || '',
        },
        {
            clientId: id,
            createdAt: existing?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            synced: false,
            pendingAction: 'delete',
            deleted: true,
        }
    );

    return { success: true, deletedOnline: false };
}

export async function loadFormsForDisplay(
    apiUrl: string = FORMS_API_URL
): Promise<StoredFormRecord[]> {
    const localDocs = await getAllLocalForms();
    const byId = new Map<string, StoredFormRecord>();
    const tombstonedIds = new Set<string>();

    for (const doc of localDocs) {
        if (!doc?._id) continue;
        const key = String(doc._id);

        if (doc.deleted || doc.pendingAction === 'delete') {
            tombstonedIds.add(key);
            continue;
        }

        byId.set(key, {
            id: key,
            name: String(doc.name || ''),
            email: String(doc.email || ''),
            createdAt: String(doc.createdAt || ''),
            updatedAt: doc.updatedAt ? String(doc.updatedAt) : undefined,
            synced: doc.synced === true,
            pendingAction: doc.pendingAction || null,
            deleted: false,
        });
    }

    try {
        const online = await checkBackendOnline(apiUrl);
        if (online) {
            const response = await fetchWithTimeout(
                apiUrl,
                { method: 'GET', cache: 'no-store' },
                5000
            );
            if (response.ok) {
                const remoteDocs = await response.json();
                if (Array.isArray(remoteDocs)) {
                    for (const item of remoteDocs) {
                        const key = String(item.clientId || item._id || '');
                        if (!key || tombstonedIds.has(key)) continue;

                        const existingLocal = byId.get(key);
                        // Don't overwrite local record if it has an unsynced offline edit
                        if (existingLocal && !existingLocal.synced) {
                            continue;
                        }

                        const record: StoredFormRecord = {
                            id: key,
                            name: String(item.name || ''),
                            email: String(item.email || ''),
                            createdAt: String(item.createdAt || ''),
                            updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
                            synced: true,
                            pendingAction: null,
                            deleted: false,
                        };
                        byId.set(key, record);

                        if (!existingLocal) {
                            await saveFormLocally(
                                { name: record.name, email: record.email },
                                {
                                    clientId: key,
                                    createdAt: record.createdAt,
                                    updatedAt: record.updatedAt,
                                    synced: true,
                                    pendingAction: null,
                                }
                            );
                        }
                    }
                }
            }
        }
    } catch {
        // Offline or API unreachable: return local cached records cleanly
    }

    return Array.from(byId.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
    );
}

export function startAutoSync(
    apiUrl: string = FORMS_API_URL,
    onSynced?: (syncedCount: number) => void
): () => void {
    const runSync = async () => {
        const count = await syncToBackendApi(apiUrl);
        if (count > 0 && onSynced) {
            onSynced(count);
        }
    };

    void runSync();

    const unsubscribeNet = NetInfo.addEventListener((state) => {
        if (state.isConnected) {
            void runSync();
        }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
            void runSync();
        }
    });

    return () => {
        unsubscribeNet();
        appStateSub.remove();
    };
}