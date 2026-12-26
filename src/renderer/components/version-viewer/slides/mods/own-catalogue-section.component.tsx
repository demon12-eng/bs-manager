import { useEffect, useState } from "react";
import { lastValueFrom } from "rxjs";
import { logRenderError } from "renderer";
import { BsmLink } from "renderer/components/shared/bsm-link.component";
import { useService } from "renderer/hooks/use-service.hook";
import { BsModsManagerService } from "renderer/services/bs-mods-manager.service";
import { BSVersion } from "shared/bs-version.interface";
import { OwnCatalogueResult, OwnModForGame } from "shared/models/mods/own-catalogue.model";

// The texts are not translated yet. Move them to the translation files once the wording is settled.

type Props = { version: BSVersion; isActive?: boolean };

/** Lists the mods of our own catalogue. Read only: selecting and installing them is not supported yet. */
export function OwnCatalogueSection({ version, isActive }: Props) {
    const modsManager = useService(BsModsManagerService);
    const [result, setResult] = useState<OwnCatalogueResult>(null);

    useEffect(() => {
        let isCancelled = false;

        if (isActive) {
            lastValueFrom(modsManager.getOwnCatalogueMods(version))
                .then(res => !isCancelled && setResult(res))
                .catch(logRenderError);
        }

        return () => {
            isCancelled = true;
            setResult(null);
        };
    }, [isActive, version]);

    return <OwnCatalogueList result={result} />;
}

export function OwnCatalogueList({ result }: { result: OwnCatalogueResult }) {
    if (!result || (!result.mods.length && !result.error)) {
        return null;
    }

    return (
        <section className="shrink-0 max-h-[35%] overflow-y-scroll scrollbar-default border-t-2 border-main-color-1 px-3 py-2 text-sm text-main-color-1 dark:text-light-main-color-1">
            <h2 className="font-bold">Our own catalogue</h2>
            {result.error
                ? <p role="alert" className="text-red-400">The catalogue file could not be used: {result.error}</p>
                : <p className="italic">For information only. These mods cannot be installed from here yet.</p>
            }
            <ul>
                {result.mods.map(mod => (
                    <li key={mod.id} className="flex gap-3 py-1" title={mod.summary}>
                        <span className="font-bold whitespace-nowrap">{mod.name}</span>
                        <span className="whitespace-nowrap">{mod.version} (build {mod.revision})</span>
                        <span className="grow">{describeState(mod)}</span>
                        <span className="whitespace-nowrap">{mod.license}</span>
                        <BsmLink className="underline whitespace-nowrap" href={mod.source.repository}>Source {mod.source.commit.slice(0, 7)}</BsmLink>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function describeState({ status, compatCheck, gameTest }: OwnModForGame): string {
    return `${status}, compatibility check: ${compatCheck}, in the game: ${gameTest}`;
}
