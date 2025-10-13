import React from 'react';
import type { EditorialInfo } from '../../types';
import { WarningIcon, CheckIcon } from '../common/icons';

interface EditorialInfoDisplayProps {
  info: EditorialInfo | null;
  isDark?: boolean;
}

export const EditorialInfoDisplay: React.FC<EditorialInfoDisplayProps> = ({ info, isDark = true }) => {
  if (!info) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">Editorial Information</h3>

      <div>
        <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Suggested Categories</label>
        <div className="flex flex-wrap gap-2">
          {info.categories.map((cat, i) => (
            <span key={i} className={`${isDark ? 'bg-indigo-500/10 text-indigo-200 border-indigo-500/20' : 'bg-indigo-100 text-indigo-800 border-indigo-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>{cat}</span>
          ))}
        </div>
      </div>

      <div>
        <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Release Requirements</label>
        <div className="space-y-3">
          <div className={`${info.modelReleaseRequired ? (isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50 border border-amber-200') : (isDark ? 'bg-green-500/10 border border-green-500/20' : 'bg-green-50 border border-green-200')} p-3 rounded-lg flex items-start gap-3`}>
            {info.modelReleaseRequired ? <WarningIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}/> : <CheckIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-green-400' : 'text-green-600'}`}/>}
            <div>
              <h5 className={`font-semibold ${info.modelReleaseRequired ? (isDark ? 'text-amber-300' : 'text-amber-700') : (isDark ? 'text-green-300' : 'text-green-700')}`}>Model Release</h5>
              <p className={`text-sm ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>{info.modelReleaseReason}</p>
            </div>
          </div>
          <div className={`${info.propertyReleaseRequired ? (isDark ? 'bg-red-500/10 border border-red-500/20' : 'bg-red-50 border border-red-200') : (isDark ? 'bg-green-500/10 border border-green-500/20' : 'bg-green-50 border border-green-200')} p-3 rounded-lg flex items-start gap-3`}>
            {info.propertyReleaseRequired ? <WarningIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-red-400' : 'text-red-600'}`}/> : <CheckIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-green-400' : 'text-green-600'}`}/>}
            <div>
              <h5 className={`font-semibold ${info.propertyReleaseRequired ? (isDark ? 'text-red-300' : 'text-red-700') : (isDark ? 'text-green-300' : 'text-green-700')}`}>Property Release</h5>
              <p className={`text-sm ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>{info.propertyReleaseReason}</p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Content Safety</label>
        <div className="space-y-3">
          <div className={`p-3 rounded-lg flex items-start gap-3 ${
            info.contentSafety.riskLevel === 'low' ? (isDark ? 'bg-green-500/10 border border-green-500/20' : 'bg-green-50 border border-green-200') :
            info.contentSafety.riskLevel === 'medium' ? (isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50 border border-amber-200') :
            (isDark ? 'bg-red-500/10 border border-red-500/20' : 'bg-red-50 border border-red-200')
          }`}>
            {info.contentSafety.riskLevel === 'low' ? <CheckIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-green-400' : 'text-green-600'}`}/> :
             info.contentSafety.riskLevel === 'medium' ? <WarningIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}/> :
             <WarningIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-red-400' : 'text-red-600'}`}/>}
            <div>
              <h5 className={`font-semibold ${
                info.contentSafety.riskLevel === 'low' ? (isDark ? 'text-green-300' : 'text-green-700') :
                info.contentSafety.riskLevel === 'medium' ? (isDark ? 'text-amber-300' : 'text-amber-700') :
                (isDark ? 'text-red-300' : 'text-red-700')
              }`}>
                Risk Level: {info.contentSafety.riskLevel.charAt(0).toUpperCase() + info.contentSafety.riskLevel.slice(1)}
              </h5>
              <p className={`text-sm ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>{info.contentSafety.explanation}</p>
            </div>
          </div>

          {info.contentSafety.contentConcerns.length > 0 && (
            <div className={`p-3 rounded-lg ${isDark ? 'bg-slate-500/10' : 'bg-slate-100'} border-0`}>
              <h5 className={`font-semibold mb-2 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>Content Concerns</h5>
              <div className="flex flex-wrap gap-2">
                {info.contentSafety.contentConcerns.map((concern, i) => (
                  <span key={i} className={`${isDark ? 'bg-red-500/10 text-red-200 border-red-500/20' : 'bg-red-100 text-red-800 border-red-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>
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
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Commercial Suitability</label>
          <div className={`${info.commercialSuitability.isCommerciallySuitable ? (isDark ? 'bg-green-500/10 border border-green-500/20' : 'bg-green-50 border border-green-200') : (isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50 border border-amber-200')} p-3 rounded-lg flex items-start gap-3`}>
            {info.commercialSuitability.isCommerciallySuitable ? <CheckIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-green-400' : 'text-green-600'}`}/> : <WarningIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}/>}
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="font-semibold text-[var(--text-primary)]">Recommended Submission:</h5>
                <span className={`${info.commercialSuitability.recommendedSubmissionType === 'commercial' ? (isDark ? 'bg-emerald-500/10 text-emerald-200 border-emerald-500/20' : 'bg-emerald-100 text-emerald-800 border-emerald-200') : (isDark ? 'bg-sky-500/10 text-sky-200 border-sky-500/20' : 'bg-sky-100 text-sky-800 border-sky-200')} text-xs font-medium px-2.5 py-1 rounded-full border`}>
                  {info.commercialSuitability.recommendedSubmissionType === 'commercial' ? 'Commercial' : 'Editorial'}
                </span>
              </div>
              {info.commercialSuitability.reasons && info.commercialSuitability.reasons.length > 0 && (
                <ul className={`list-disc list-inside text-sm space-y-1 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>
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
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Intellectual Property Checks</label>
          <div className={`p-3 rounded-lg space-y-3 ${isDark ? 'bg-slate-500/10' : 'bg-slate-100'} border-0`}>
            <div className="flex flex-wrap gap-2">
              {info.intellectualProperty.trademarkOrLogoPresent && (
                <span className={`${isDark ? 'bg-red-500/10 text-red-200 border-red-500/20' : 'bg-red-100 text-red-800 border-red-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Trademarks/Logos Present</span>
              )}
              {info.intellectualProperty.copyrightedArtPresent && (
                <span className={`${isDark ? 'bg-red-500/10 text-red-200 border-red-500/20' : 'bg-red-100 text-red-800 border-red-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Copyrighted Art Present</span>
              )}
              {info.intellectualProperty.identifiableProductsPrimarySubject && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Identifiable Product Subject</span>
              )}
              {info.intellectualProperty.governmentSymbolsOrDocuments && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Gov Symbols/Documents</span>
              )}
              {info.intellectualProperty.currencyOrFinancialInstruments && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Currency/Financial Instruments</span>
              )}
            </div>
            {info.intellectualProperty.restrictedLocations && info.intellectualProperty.restrictedLocations.length > 0 && (
              <div>
                <h5 className={`font-semibold mb-1 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>Restricted Locations</h5>
                <div className="flex flex-wrap gap-2">
                  {info.intellectualProperty.restrictedLocations.map((loc, i) => (
                    <span key={i} className={`${isDark ? 'bg-slate-400/10 text-[var(--text-primary)] border-slate-400/20' : 'bg-slate-100 text-slate-800 border-slate-300'} text-xs font-medium px-2.5 py-1 rounded-full border`}>{loc}</span>
                  ))}
                </div>
              </div>
            )}
            {info.intellectualProperty.notes && (
              <p className={`text-sm ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>{info.intellectualProperty.notes}</p>
            )}
          </div>
        </div>
      )}

      {info.namesAndCharacters && (
        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Names & Characters</label>
          <div className={`p-3 rounded-lg space-y-3 ${isDark ? 'bg-slate-500/10' : 'bg-slate-100'} border-0`}>
            {info.namesAndCharacters.requiresEditorialOnly && (
              <div className="flex items-center gap-2">
                <WarningIcon className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}/>
                <span className={`text-sm ${isDark ? 'text-amber-200' : 'text-amber-700'}`}>Requires editorial-only due to detected names/characters</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {info.namesAndCharacters.realPersonNamesDetected?.map((n, i) => (
                <span key={`real-${i}`} className={`${isDark ? 'bg-slate-400/10 text-[var(--text-primary)] border-slate-400/20' : 'bg-slate-100 text-slate-800 border-slate-300'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Real Name: {n}</span>
              ))}
              {info.namesAndCharacters.celebrityOrPublicFigureReferences?.map((n, i) => (
                <span key={`cel-${i}`} className={`${isDark ? 'bg-red-500/10 text-red-200 border-red-500/20' : 'bg-red-100 text-red-800 border-red-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Celebrity: {n}</span>
              ))}
              {info.namesAndCharacters.fictionalCharacterReferences?.map((n, i) => (
                <span key={`fic-${i}`} className={`${isDark ? 'bg-red-500/10 text-red-200 border-red-500/20' : 'bg-red-100 text-red-800 border-red-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Fictional: {n}</span>
              ))}
              {info.namesAndCharacters.artistNamesOrStyles?.map((n, i) => (
                <span key={`art-${i}`} className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Artist/Style: {n}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {info.aiDisclosure && (
        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>AI Disclosure</label>
          <div className={`p-3 rounded-lg flex items-center gap-3 flex-wrap ${isDark ? 'bg-slate-500/10' : 'bg-slate-100'} border-0`}>
            {info.aiDisclosure.likelyAIGenerated ? (
              <span className={`${isDark ? 'bg-indigo-500/10 text-indigo-200 border-indigo-500/20' : 'bg-indigo-100 text-indigo-800 border-indigo-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Likely AI-generated</span>
            ) : (
              <span className={`${isDark ? 'bg-slate-400/10 text-[var(--text-primary)] border-slate-400/20' : 'bg-slate-100 text-slate-800 border-slate-300'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Not clearly AI-generated</span>
            )}
            {info.aiDisclosure.disclosureRecommended && (
              <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Disclosure Recommended</span>
            )}
            <span className={`${isDark ? 'bg-sky-500/10 text-sky-200 border-sky-500/20' : 'bg-sky-100 text-sky-800 border-sky-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Category: {info.aiDisclosure.suggestedCategory}</span>
          </div>
        </div>
      )}

      {info.technicalFlags && (
        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Technical Flags</label>
          <div className={`p-3 rounded-lg space-y-3 ${isDark ? 'bg-slate-500/10' : 'bg-slate-100'} border-0`}>
            <div className="flex flex-wrap gap-2">
              {info.technicalFlags.focusIssues && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Focus Issues</span>
              )}
              {info.technicalFlags.exposureIssues && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Exposure Issues</span>
              )}
              {info.technicalFlags.compositionIssues && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Composition Issues</span>
              )}
              {info.technicalFlags.artifactsOrNoise && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Artifacts/Noise</span>
              )}
              {info.technicalFlags.colorProfileIssues && (
                <span className={`${isDark ? 'bg-amber-500/10 text-amber-200 border-amber-500/20' : 'bg-amber-100 text-amber-800 border-amber-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>Color Profile</span>
              )}
            </div>
            {info.technicalFlags.explanation && (
              <p className={`text-sm ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>{info.technicalFlags.explanation}</p>
            )}
          </div>
        </div>
      )}

      {info.recommendations && (
        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Recommendations</label>
          <div className="space-y-3">
            {info.recommendations.mustFixBeforeSubmission && info.recommendations.mustFixBeforeSubmission.length > 0 && (
              <div className={`p-3 rounded-lg ${isDark ? 'bg-red-500/10 border border-red-500/20' : 'bg-red-50 border border-red-200'}`}>
                <h5 className={`font-semibold mb-1 ${isDark ? 'text-red-300' : 'text-red-700'}`}>Must Fix Before Submission</h5>
                <ul className={`list-disc list-inside text-sm space-y-1 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>
                  {info.recommendations.mustFixBeforeSubmission.map((r, i) => (
                    <li key={`mf-${i}`}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {info.recommendations.niceToImprove && info.recommendations.niceToImprove.length > 0 && (
              <div className={`p-3 rounded-lg ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50 border border-amber-200'}`}>
                <h5 className={`font-semibold mb-1 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>Nice To Improve</h5>
                <ul className={`list-disc list-inside text-sm space-y-1 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>
                  {info.recommendations.niceToImprove.map((r, i) => (
                    <li key={`ni-${i}`}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {(info.recommendations.suggestedCategories && info.recommendations.suggestedCategories.length > 0) && (
              <div>
                <h5 className={`font-semibold mb-2 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>Additional Suggested Categories</h5>
                <div className="flex flex-wrap gap-2">
                  {info.recommendations.suggestedCategories.map((cat, i) => (
                    <span key={`sc-${i}`} className={`${isDark ? 'bg-indigo-500/10 text-indigo-200 border-indigo-500/20' : 'bg-indigo-100 text-indigo-800 border-indigo-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>{cat}</span>
                  ))}
                </div>
              </div>
            )}
            {(info.recommendations.keywordHints && info.recommendations.keywordHints.length > 0) && (
              <div>
                <h5 className={`font-semibold mb-2 ${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'}`}>Keyword Hints</h5>
                <div className="flex flex-wrap gap-2">
                  {info.recommendations.keywordHints.map((k, i) => (
                    <span key={`kh-${i}`} className={`${isDark ? 'bg-slate-400/10 text-[var(--text-primary)] border-slate-400/20' : 'bg-slate-100 text-slate-800 border-slate-300'} text-xs font-medium px-2.5 py-1 rounded-full border`}>{k}</span>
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


