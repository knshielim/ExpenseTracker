import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import { SearchIllustration } from '@/components/illustrations';

export default function NotFoundPage() {
  return (
    <EmptyState
      illustration={<SearchIllustration />}
      title="This page wandered off"
      body="We couldn't find what you were looking for. It might have moved — or never existed."
      action={
        <Button asChild>
          <Link to="/">Back to overview</Link>
        </Button>
      }
    />
  );
}
