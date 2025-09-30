import React from 'react';
import type { EditorialInfo } from '../types';
import { WarningIcon, CheckIcon } from './icons';

interface EditorialInfoDisplayProps {
  info: EditorialInfo | null;
}

export const EditorialInfoDisplay: React.FC<EditorialInfoDisplayProps> = ({ info }) => {
  if (!info) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">Editorial Information</h3>

      <div>
        <label className="block text-sm font-medium text-sky-400 mb-2">Suggested Categories</label>
        <div className="flex flex-wrap gap-2">
          {info.categories.map((cat, i) => (
            <span key={i} className="bg-indigo-500/10 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20">{cat}</span>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-sky-400 mb-2">Release Requirements</label>
        <div className="space-y-3">
          <div className={`${info.modelReleaseRequired ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-green-500/10 border border-green-500/20'} p-3 rounded-lg flex items-start gap-3`}>
            {info.modelReleaseRequired ? <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/> : <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/>}
            <div>
              <h5 className={`font-semibold ${info.modelReleaseRequired ? 'text-amber-300' : 'text-green-300'}`}>Model Release</h5>
              <p className="text-sm text-[var(--text-secondary)]">{info.modelReleaseReason}</p>
            </div>
          </div>
          <div className={`${info.propertyReleaseRequired ? 'bg-red-500/10 border border-red-500/20' : 'bg-green-500/10 border border-green-500/20'} p-3 rounded-lg flex items-start gap-3`}>
            {info.propertyReleaseRequired ? <WarningIcon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5"/> : <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/>}
            <div>
              <h5 className={`font-semibold ${info.propertyReleaseRequired ? 'text-red-300' : 'text-green-300'}`}>Property Release</h5>
              <p className="text-sm text-[var(--text-secondary)]">{info.propertyReleaseReason}</p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-sky-400 mb-2">Content Safety</label>
        <div className="space-y-3">
          <div className={`p-3 rounded-lg flex items-start gap-3 ${
            info.contentSafety.riskLevel === 'low' ? 'bg-green-500/10 border border-green-500/20' :
            info.contentSafety.riskLevel === 'medium' ? 'bg-amber-500/10 border border-amber-500/20' :
            'bg-red-500/10 border border-red-500/20'
          }`}>
            {info.contentSafety.riskLevel === 'low' ? <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/> :
             info.contentSafety.riskLevel === 'medium' ? <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/> :
             <WarningIcon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5"/>}
            <div>
              <h5 className={`font-semibold ${
                info.contentSafety.riskLevel === 'low' ? 'text-green-300' :
                info.contentSafety.riskLevel === 'medium' ? 'text-amber-300' :
                'text-red-300'
              }`}>
                Risk Level: {info.contentSafety.riskLevel.charAt(0).toUpperCase() + info.contentSafety.riskLevel.slice(1)}
              </h5>
              <p className="text-sm text-[var(--text-secondary)]">{info.contentSafety.explanation}</p>
            </div>
          </div>

          {info.contentSafety.contentConcerns.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-500/10 border border-[var(--border-hover)]/20">
              <h5 className="font-semibold text-[var(--text-secondary)] mb-2">Content Concerns</h5>
              <div className="flex flex-wrap gap-2">
                {info.contentSafety.contentConcerns.map((concern, i) => (
                  <span key={i} className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">
                    {concern}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {info.commercialSuitability && (
        <div>
          <label className="block text-sm font-medium text-sky-400 mb-2">Commercial Suitability</label>
          <div className={`${info.commercialSuitability.isCommerciallySuitable ? 'bg-green-500/10 border border-green-500/20' : 'bg-amber-500/10 border border-amber-500/20'} p-3 rounded-lg flex items-start gap-3`}>
            {info.commercialSuitability.isCommerciallySuitable ? <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/> : <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/>}
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="font-semibold text-[var(--text-primary)]">Recommended Submission:</h5>
                <span className={`${info.commercialSuitability.recommendedSubmissionType === 'commercial' ? 'bg-emerald-500/10 text-emerald-200 border-emerald-500/20' : 'bg-sky-500/10 text-sky-200 border-sky-500/20'} text-xs font-medium px-2.5 py-1 rounded-full border`}>
                  {info.commercialSuitability.recommendedSubmissionType === 'commercial' ? 'Commercial' : 'Editorial'}
                </span>
              </div>
              {info.commercialSuitability.reasons && info.commercialSuitability.reasons.length > 0 && (
                <ul className="list-disc list-inside text-sm text-[var(--text-secondary)] space-y-1">
                  {info.commercialSuitability.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {info.intellectualProperty && (
        <div>
          <label className="block text-sm font-medium text-sky-400 mb-2">Intellectual Property Checks</label>
          <div className="p-3 rounded-lg bg-slate-500/10 border border-[var(--border-hover)]/20 space-y-3">
            <div className="flex flex-wrap gap-2">
              {info.intellectualProperty.trademarkOrLogoPresent && (
                <span className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Trademarks/Logos Present</span>
              )}
              {info.intellectualProperty.copyrightedArtPresent && (
                <span className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Copyrighted Art Present</span>
              )}
              {info.intellectualProperty.identifiableProductsPrimarySubject && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Identifiable Product Subject</span>
              )}
              {info.intellectualProperty.governmentSymbolsOrDocuments && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Gov Symbols/Documents</span>
              )}
              {info.intellectualProperty.currencyOrFinancialInstruments && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Currency/Financial Instruments</span>
              )}
            </div>
            {info.intellectualProperty.restrictedLocations && info.intellectualProperty.restrictedLocations.length > 0 && (
              <div>
                <h5 className="font-semibold text-[var(--text-secondary)] mb-1">Restricted Locations</h5>
                <div className="flex flex-wrap gap-2">
                  {info.intellectualProperty.restrictedLocations.map((loc, i) => (
                    <span key={i} className="bg-slate-400/10 text-[var(--text-primary)] text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">{loc}</span>
                  ))}
                </div>
              </div>
            )}
            {info.intellectualProperty.notes && (
              <p className="text-sm text-[var(--text-secondary)]">{info.intellectualProperty.notes}</p>
            )}
          </div>
        </div>
      )}

      {info.namesAndCharacters && (
        <div>
          <label className="block text-sm font-medium text-sky-400 mb-2">Names & Characters</label>
          <div className="p-3 rounded-lg bg-slate-500/10 border border-[var(--border-hover)]/20 space-y-3">
            {info.namesAndCharacters.requiresEditorialOnly && (
              <div className="flex items-center gap-2">
                <WarningIcon className="w-5 h-5 text-amber-400"/>
                <span className="text-sm text-amber-200">Requires editorial-only due to detected names/characters</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {info.namesAndCharacters.realPersonNamesDetected?.map((n, i) => (
                <span key={`real-${i}`} className="bg-slate-400/10 text-[var(--text-primary)] text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">Real Name: {n}</span>
              ))}
              {info.namesAndCharacters.celebrityOrPublicFigureReferences?.map((n, i) => (
                <span key={`cel-${i}`} className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Celebrity: {n}</span>
              ))}
              {info.namesAndCharacters.fictionalCharacterReferences?.map((n, i) => (
                <span key={`fic-${i}`} className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Fictional: {n}</span>
              ))}
              {info.namesAndCharacters.artistNamesOrStyles?.map((n, i) => (
                <span key={`art-${i}`} className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Artist/Style: {n}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {info.aiDisclosure && (
        <div>
          <label className="block text-sm font-medium text-sky-400 mb-2">AI Disclosure</label>
          <div className="p-3 rounded-lg bg-slate-500/10 border border-[var(--border-hover)]/20 flex items-center gap-3 flex-wrap">
            {info.aiDisclosure.likelyAIGenerated ? (
              <span className="bg-indigo-500/10 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20">Likely AI-generated</span>
            ) : (
              <span className="bg-slate-400/10 text-[var(--text-primary)] text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">Not clearly AI-generated</span>
            )}
            {info.aiDisclosure.disclosureRecommended && (
              <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Disclosure Recommended</span>
            )}
            <span className="bg-sky-500/10 text-sky-200 text-xs font-medium px-2.5 py-1 rounded-full border border-sky-500/20">Category: {info.aiDisclosure.suggestedCategory}</span>
          </div>
        </div>
      )}

      {info.technicalFlags && (
        <div>
          <label className="block text-sm font-medium text-sky-400 mb-2">Technical Flags</label>
          <div className="p-3 rounded-lg bg-slate-500/10 border border-[var(--border-hover)]/20 space-y-3">
            <div className="flex flex-wrap gap-2">
              {info.technicalFlags.focusIssues && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Focus Issues</span>
              )}
              {info.technicalFlags.exposureIssues && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Exposure Issues</span>
              )}
              {info.technicalFlags.compositionIssues && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Composition Issues</span>
              )}
              {info.technicalFlags.artifactsOrNoise && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Artifacts/Noise</span>
              )}
              {info.technicalFlags.colorProfileIssues && (
                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Color Profile</span>
              )}
            </div>
            {info.technicalFlags.explanation && (
              <p className="text-sm text-[var(--text-secondary)]">{info.technicalFlags.explanation}</p>
            )}
          </div>
        </div>
      )}

      {info.recommendations && (
        <div>
          <label className="block text-sm font-medium text-sky-400 mb-2">Recommendations</label>
          <div className="space-y-3">
            {info.recommendations.mustFixBeforeSubmission && info.recommendations.mustFixBeforeSubmission.length > 0 && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <h5 className="font-semibold text-red-300 mb-1">Must Fix Before Submission</h5>
                <ul className="list-disc list-inside text-sm text-[var(--text-secondary)] space-y-1">
                  {info.recommendations.mustFixBeforeSubmission.map((r, i) => (
                    <li key={`mf-${i}`}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {info.recommendations.niceToImprove && info.recommendations.niceToImprove.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <h5 className="font-semibold text-amber-300 mb-1">Nice To Improve</h5>
                <ul className="list-disc list-inside text-sm text-[var(--text-secondary)] space-y-1">
                  {info.recommendations.niceToImprove.map((r, i) => (
                    <li key={`ni-${i}`}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {(info.recommendations.suggestedCategories && info.recommendations.suggestedCategories.length > 0) && (
              <div>
                <h5 className="font-semibold text-[var(--text-secondary)] mb-2">Additional Suggested Categories</h5>
                <div className="flex flex-wrap gap-2">
                  {info.recommendations.suggestedCategories.map((cat, i) => (
                    <span key={`sc-${i}`} className="bg-indigo-500/10 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20">{cat}</span>
                  ))}
                </div>
              </div>
            )}
            {(info.recommendations.keywordHints && info.recommendations.keywordHints.length > 0) && (
              <div>
                <h5 className="font-semibold text-[var(--text-secondary)] mb-2">Keyword Hints</h5>
                <div className="flex flex-wrap gap-2">
                  {info.recommendations.keywordHints.map((k, i) => (
                    <span key={`kh-${i}`} className="bg-slate-400/10 text-[var(--text-primary)] text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">{k}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


