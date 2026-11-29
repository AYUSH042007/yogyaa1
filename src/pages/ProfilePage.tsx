import React from 'react';
import { StudentProfileWizard } from '../components/StudentProfileWizard';
import { ProfileDocumentsSection } from '../components/ProfileDocumentsSection';
import { PrivacyNotice } from '../components/DisclaimerBanner';

export const ProfilePage: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 pt-6">
        <PrivacyNotice />
      </div>
      <StudentProfileWizard mode="profile" />
      <ProfileDocumentsSection />
    </div>
  );
};
