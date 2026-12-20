import { useQuery } from '@tanstack/react-query';
import { profileService, type UserProfileData } from '../services/profileService';

export function useProfile() {
  return useQuery<UserProfileData>({
    queryKey: ['profile'],
    queryFn: profileService.getProfile,
    staleTime: 5 * 60 * 1000,
    retry: 1
  });
}
