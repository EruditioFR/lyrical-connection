import React from 'react';
import { RepertoireManager } from './RepertoireManager';
interface RepertoireTabProps {
  artistProfileId: string;
  readOnly?: boolean;
}
const RepertoireTab = ({
  artistProfileId,
  readOnly = false
}: RepertoireTabProps) => {
  return <div className="space-y-6">
      <div>
        
        
        <RepertoireManager artistProfileId={artistProfileId} readOnly={readOnly} />
      </div>
    </div>;
};
export default RepertoireTab;