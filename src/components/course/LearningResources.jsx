import { publicContentMetadata } from '../../lib/externalContent.js';

/** Supplemental links are never required for local practice. React escapes labels. */
export default function LearningResources({task, showLinks=true}) {
  const meta=publicContentMetadata({...task,source:task?.contentSource||task?.source});
  const {contentSource:source,learningResources:resources}=meta;
  if(!source && !resources.length)return null;
  return <section className="learning-resources" aria-label="Learning resources and attribution">
    {showLinks && resources.length>0 && <>
      <h3>Additional Learning Resources</h3>
      <p>Optional external support. You can complete the activity here.</p>
      <ul>{resources.map((resource,index)=><li key={resource.url+index}>
        <a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.title}</a>
        {resource.provider && <span> · {resource.provider}</span>}
      </li>)}</ul>
    </>}
    {source && <div className="hint">
      Source: <a href={source.url} target="_blank" rel="noopener noreferrer">{source.provider}</a>
      {source.license && <> · {source.license}</>}
      {source.licenseText && <details><summary>Copyright and license</summary><pre style={{whiteSpace:'pre-wrap'}}>{source.licenseText}</pre>
        {source.repository && <a href={source.repository} target="_blank" rel="noopener noreferrer">Source repository</a>}
        {source.revision && <p>Revision: <code>{source.revision}</code></p>}
      </details>}
    </div>}
  </section>;
}
