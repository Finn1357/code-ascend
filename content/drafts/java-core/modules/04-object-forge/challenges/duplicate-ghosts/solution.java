import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

public class DuplicateGhosts {
    /** A scanned badge. Two badges are the same badge when id and level are equal. */
    static class Badge {
        final String id;
        final int level;

        Badge(String id, int level) {
            this.id = id;
            this.level = level;
        }

        @Override
        public boolean equals(Object other) {
            if (!(other instanceof Badge)) return false;
            Badge badge = (Badge) other;
            return badge.id.equals(id) && badge.level == level;
        }

        @Override
        public int hashCode() {
            return Objects.hash(id, level);
        }
    }

    /** How many different badges were scanned. Scans look like "B7/3": id, slash, level. */
    static int uniqueBadges(List<String> scans) {
        Set<Badge> seen = new HashSet<>();
        for (String scan : scans) {
            String[] parts = scan.split("/");
            seen.add(new Badge(parts[0], Integer.parseInt(parts[1])));
        }
        return seen.size();
    }
}
