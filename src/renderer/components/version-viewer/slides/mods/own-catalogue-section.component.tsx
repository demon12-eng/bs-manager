import { useEffect, useState } from "react";
import { lastValueFrom } from "rxjs";
import { logRenderError } from "renderer";
import { useService } from "renderer/hooks/use-service.hook";
import { BsModsManagerService } from "renderer/services/bs-mods-manager.service";
import { BSVersion } from "shared/bs-version.interface";
import { OwnCatalogueNotice, OwnModInfo } from "shared/models/mods/own-catalogue.model";

// The texts are not translated yet. Move them to the translation files once the wording is settled.

function describeOwnMod(own: OwnModInfo): string {
    return [
        `From our own catalogue, build ${own.revision}, source ${own.commit.slice(0, 7)}, licence ${own.license}`,
        `Compatibility check: ${own.compatCheck}. In the game: ${own.gameTest}`,
        own.missingDependencies.length ? `Not available for this version, but needed: ${own.missingDependencies.join(", ")}` : "",
        own.notes ?? "",
    ].filter(Boolean).join("\n");
}

/** Marks a mod of ours in the list. Yellow if something speaks against using it without a look. */
export function OwnModBadge({ own }: Readonly<{ own: OwnModInfo }>) {
    const needsCare = own.compatCheck !== "passed" || own.gameTest !== "passed" || own.missingDependencies.length > 0;

    return (
        <span className={`ml-2 rounded px-1.5 text-xs font-normal text-black ${needsCare ? "bg-yellow-400" : "bg-green-400"}`} title={describeOwnMod(own)}>
            {needsCare ? "Ours, untested" : "Ours"}
        </span>
    );
}

type Props = { version: BSVersion; isActive?: boolean };

/** Below the list: why our catalogue could not be used, and which of our mods should not be used. */
export function OwnCatalogueSection({ version, isActive }: Props) {
    const modsManager = useService(BsModsManagerService);
    const [notice, setNotice] = useState<OwnCatalogueNotice>(null);

    useEffect(() => {
        let isCancelled = false;

        if (isActive) {
            lastValueFrom(modsManager.getOwnCatalogueNotice(version))
                .then(res => !isCancelled && setNotice(res))
                .catch(logRenderError);
        }

        return () => {
            isCancelled = true;
            setNotice(null);
        };
    }, [isActive, version]);

    return <OwnCatalogueMessages notice={notice} />;
}

export function OwnCatalogueMessages({ notice }: { notice: OwnCatalogueNotice }) {
    if (!notice || (!notice.blocked.length && !notice.error)) {
        return null;
    }

    return (
        <section className="shrink-0 max-h-[35%] overflow-y-auto scrollbar-default border-t-2 border-main-color-1 px-3 py-2 text-sm text-main-color-1 dark:text-light-main-color-1">
            {notice.error && <p role="alert" className="text-red-400">Our own mods are not listed, because the catalogue could not be used: {notice.error}</p>}
            {notice.blocked.length > 0 && (
                <>
                    <h2 className="font-bold">Not usable with this game version</h2>
                    <ul>
                        {notice.blocked.map(mod => <li key={mod.name}>{mod.name} {mod.version}{mod.notes && `: ${mod.notes}`}</li>)}
                    </ul>
                </>
            )}
        </section>
    );
}
