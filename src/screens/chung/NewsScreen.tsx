import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
  TextInput,
  Modal,
  Linking,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useTheme } from '../../contexts/ThemeContext';
import {
  newsService,
  NewsItem,
  NewsCategory,
  NewsFile,
  NewsComment,
} from '../../services/chung/newsService';

type FeedTab = 'all' | 'featured' | 'saved';

const normalizeText = (s: string): string =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const isRecentNews = (dateStr?: string | null): boolean => {
  if (!dateStr) return false;
  try {
    let d: Date;
    if (dateStr.includes('/')) {
      const [day, month, year] = dateStr.split('/').map(Number);
      d = new Date(year, month - 1, day);
    } else if (dateStr.length >= 8) {
      d = new Date(
        parseInt(dateStr.slice(0, 4), 10),
        parseInt(dateStr.slice(4, 6), 10) - 1,
        parseInt(dateStr.slice(6, 8), 10),
      );
    } else {
      return false;
    }
    const diffDays = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= -1 && diffDays <= 3;
  } catch {
    return false;
  }
};

const estimateReadMinutes = (plainText: string): number => {
  const words = plainText.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
};

const getFileBadge = (fileName: string): { icon: keyof typeof MaterialIcons.glyphMap; color: string; bg: string; ext: string } => {
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.pdf')) {
    return { icon: 'picture-as-pdf', color: '#DC2626', bg: '#FEE2E2', ext: 'PDF' };
  }
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) {
    return { icon: 'description', color: '#2563EB', bg: '#DBEAFE', ext: 'DOC' };
  }
  if (lower.endsWith('.xls') || lower.endsWith('.xlsx')) {
    return { icon: 'table-chart', color: '#059669', bg: '#D1FAE5', ext: 'XLS' };
  }
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp')) {
    return { icon: 'image', color: '#7C3AED', bg: '#EDE9FE', ext: 'IMG' };
  }
  return { icon: 'attach-file', color: '#475569', bg: '#F1F5F9', ext: 'FILE' };
};

const AVATAR_COLORS = ['#2563EB', '#059669', '#D97706', '#7C3AED', '#DB2777', '#0891B2'];
const getAvatarColor = (name: string): string => {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
};

const getInitials = (name: string): string => {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

const HERO_GRADIENTS: [string, string][] = [
  ['#1E3A8A', '#2563EB'],
  ['#0F4C81', '#0284C7'],
  ['#312E81', '#4F46E5'],
];

const NewsScreen = () => {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const detailScrollRef = useRef<ScrollView>(null);

  const [newsList, setNewsList] = useState<NewsItem[]>([]);
  const [bookmarkedNews, setBookmarkedNews] = useState<NewsItem[]>([]);
  const [categories, setCategories] = useState<NewsCategory[]>([]);
  const [activeTab, setActiveTab] = useState<FeedTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Detail modal state
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);
  const [newsFiles, setNewsFiles] = useState<NewsFile[]>([]);
  const [comments, setComments] = useState<NewsComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [savingBookmarkId, setSavingBookmarkId] = useState<string | null>(null);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarkedNews.map((b) => b.ID)),
    [bookmarkedNews],
  );

  const loadData = useCallback(async (forceRefresh = false) => {
    try {
      if (!forceRefresh) setIsLoading(true);
      const [newsRes, catsRes, savedRes] = await Promise.allSettled([
        newsService.getNewsList(forceRefresh ? { forceRefresh: true } : undefined),
        newsService.getNewsCategories(forceRefresh),
        newsService.getBookmarkedNews(),
      ]);

      if (newsRes.status === 'fulfilled') setNewsList(newsRes.value || []);
      if (catsRes.status === 'fulfilled') setCategories(catsRes.value || []);
      if (savedRes.status === 'fulfilled') setBookmarkedNews(savedRes.value || []);
    } catch (error) {
      console.error('[NewsScreen] Error loading news:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadData(true);
    setIsRefreshing(false);
  }, [loadData]);

  const featuredNews = useMemo(
    () => newsList.filter((item) => item.TIEUDIEM === 1),
    [newsList],
  );

  // Nguồn tin hiển thị theo tab
  const sourceList = useMemo(() => {
    if (activeTab === 'featured') return featuredNews;
    if (activeTab === 'saved') {
      // Gộp thêm metadata đầy đủ từ newsList nếu tin đã lưu có mặt trong danh sách chính
      const mapById = new Map(newsList.map((n) => [n.ID, n]));
      return bookmarkedNews.map((b) => mapById.get(b.ID) || b);
    }
    return newsList;
  }, [activeTab, newsList, featuredNews, bookmarkedNews]);

  // Lọc theo đơn vị & từ khóa không dấu
  const filteredNews = useMemo(() => {
    let list = sourceList;
    if (selectedCategory !== 'all') {
      list = list.filter((item) => item.DAOTAO_COCAUTOCHUC_ID === selectedCategory);
    }
    const kw = normalizeText(searchKeyword);
    if (kw) {
      list = list.filter((item) => {
        const haystack = normalizeText(
          `${item.TIEUDE || ''} ${item.MOTA || ''} ${item.DAOTAO_COCAUTOCHUC_TEN || ''} ${item.NGUOITAO_TENDAYDU || ''}`,
        );
        return haystack.includes(kw);
      });
    }
    return list;
  }, [sourceList, selectedCategory, searchKeyword]);

  // Carousel nổi bật ở đầu khi xem tab Tất cả & chưa lọc
  const showHeroCarousel =
    activeTab === 'all' &&
    selectedCategory === 'all' &&
    searchKeyword.trim() === '' &&
    newsList.length > 0;

  const heroItems = useMemo(() => {
    if (featuredNews.length > 0) return featuredNews.slice(0, 5);
    return newsList.slice(0, 3);
  }, [featuredNews, newsList]);

  // Tin liên quan trong popup chi tiết
  const relatedNews = useMemo(() => {
    if (!selectedNews) return [];
    const sameDept = newsList.filter(
      (n) =>
        n.ID !== selectedNews.ID &&
        selectedNews.DAOTAO_COCAUTOCHUC_ID &&
        n.DAOTAO_COCAUTOCHUC_ID === selectedNews.DAOTAO_COCAUTOCHUC_ID,
    );
    const pool = sameDept.length > 0 ? sameDept : newsList.filter((n) => n.ID !== selectedNews.ID);
    return pool.slice(0, 3);
  }, [selectedNews, newsList]);

  const markImageBroken = useCallback((key: string) => {
    setBrokenImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const openNewsDetail = useCallback(async (news: NewsItem) => {
    setSelectedNews(news);
    setShowDetail(true);
    setNewsFiles([]);
    setComments([]);
    setCommentText('');
    setLoadingContent(true);
    setLoadingComments(true);

    requestAnimationFrame(() => {
      detailScrollRef.current?.scrollTo({ y: 0, animated: false });
    });

    // Ghi nhận lượt xem ngầm
    newsService.addNewsView(news.ID).catch(() => {});

    // Tải song song nội dung chi tiết, tệp đính kèm và bình luận
    const [contentRes, filesRes, commentsRes] = await Promise.allSettled([
      newsService.getNewsContent(news.ID),
      newsService.getNewsFiles(news.ID),
      newsService.getNewsComments(news.ID),
    ]);

    if (contentRes.status === 'fulfilled' && contentRes.value) {
      setSelectedNews((cur) =>
        cur && cur.ID === news.ID ? { ...cur, NOIDUNG: contentRes.value } : cur,
      );
    }
    if (filesRes.status === 'fulfilled') {
      setNewsFiles(filesRes.value || []);
    }
    setLoadingContent(false);

    if (commentsRes.status === 'fulfilled') {
      setComments(commentsRes.value || []);
    }
    setLoadingComments(false);
  }, []);

  const closeDetail = useCallback(() => {
    setShowDetail(false);
    setCommentText('');
  }, []);

  const handleBookmark = useCallback(
    async (news: NewsItem) => {
      if (bookmarkedIds.has(news.ID)) {
        Alert.alert('Đã lưu', 'Bản tin này đã nằm trong mục "Đã lưu" của bạn.');
        return;
      }
      if (savingBookmarkId) return;
      setSavingBookmarkId(news.ID);
      const res = await newsService.saveNewsBookmark(news.ID);
      setSavingBookmarkId(null);

      if (res.success) {
        setBookmarkedNews((prev) =>
          prev.some((x) => x.ID === news.ID) ? prev : [news, ...prev],
        );
        Alert.alert('Thành công', 'Đã lưu bản tin vào mục "Đã lưu".');
      } else {
        Alert.alert('Thông báo', res.message || 'Không thể lưu bản tin lúc này.');
      }
    },
    [bookmarkedIds, savingBookmarkId],
  );

  const handleSubmitComment = useCallback(async () => {
    if (!selectedNews) return;
    const text = commentText.trim();
    if (!text || submittingComment) return;

    setSubmittingComment(true);
    const res = await newsService.postNewsComment(selectedNews.ID, text);
    if (!res.success) {
      setSubmittingComment(false);
      Alert.alert('Không gửi được', res.message || 'Vui lòng thử lại sau.');
      return;
    }

    setCommentText('');
    try {
      const updated = await newsService.getNewsComments(selectedNews.ID);
      setComments(updated || []);
    } catch {
      // Giữ danh sách hiện tại nếu tải lại lỗi
    } finally {
      setSubmittingComment(false);
    }
  }, [selectedNews, commentText, submittingComment]);

  const detailPlainText = useMemo(
    () => newsService.stripHtmlAndDecode(selectedNews?.NOIDUNG || selectedNews?.MOTA),
    [selectedNews?.NOIDUNG, selectedNews?.MOTA],
  );

  const detailEmbeddedLinks = useMemo(
    () => newsService.extractLinks(selectedNews?.NOIDUNG),
    [selectedNews?.NOIDUNG],
  );

  const renderHeroCard = (news: NewsItem, index: number) => {
    const imageUrl = newsService.getImageUrl(news.DUONGDANANHHIENTHI);
    const imgKey = `hero_${news.ID}`;
    const hasImage = !!imageUrl && !brokenImages[imgKey];
    const isFeatured = news.TIEUDIEM === 1;
    const isSaved = bookmarkedIds.has(news.ID);
    const gradientColors = HERO_GRADIENTS[index % HERO_GRADIENTS.length];

    return (
      <TouchableOpacity
        key={news.ID}
        style={styles.heroCard}
        activeOpacity={0.88}
        onPress={() => openNewsDetail(news)}
      >
        {hasImage ? (
          <Image
            source={{ uri: imageUrl! }}
            style={styles.heroBg}
            resizeMode="cover"
            onError={() => markImageBroken(imgKey)}
          />
        ) : (
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroBg}
          />
        )}

        <LinearGradient
          colors={
            hasImage
              ? ['rgba(15,23,42,0.12)', 'rgba(15,23,42,0.55)', 'rgba(15,23,42,0.92)']
              : ['rgba(255,255,255,0.06)', 'rgba(15,23,42,0.22)', 'rgba(15,23,42,0.68)']
          }
          style={styles.heroBg}
        />

        {!hasImage && (
          <View pointerEvents="none" style={styles.heroWatermark}>
            <MaterialIcons name="campaign" size={88} color="rgba(255,255,255,0.12)" />
          </View>
        )}

        <View style={styles.heroContent}>
          <View style={styles.heroTopRow}>
            <View style={[styles.heroPill, isFeatured ? styles.heroPillFeatured : styles.heroPillLatest]}>
              <MaterialIcons
                name={isFeatured ? 'star' : 'bolt'}
                size={12}
                color={isFeatured ? '#78350F' : '#FFFFFF'}
              />
              <Text style={[styles.heroPillText, isFeatured && styles.heroPillTextFeatured]}>
                {isFeatured ? 'TIÊU ĐIỂM' : 'MỚI NHẤT'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.heroBookmarkBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => handleBookmark(news)}
            >
              <MaterialIcons
                name={isSaved ? 'bookmark' : 'bookmark-border'}
                size={18}
                color={isSaved ? '#FBBF24' : '#FFFFFF'}
              />
            </TouchableOpacity>
          </View>

          <View>
            <Text style={styles.heroTitle} numberOfLines={2}>
              {news.TIEUDE}
            </Text>
            <View style={styles.heroMetaRow}>
              <Text style={styles.heroMetaText} numberOfLines={1}>
                {news.DAOTAO_COCAUTOCHUC_TEN || 'Nhà trường'}
              </Text>
              <Text style={styles.heroDot}>•</Text>
              <Text style={styles.heroTimeText}>
                {newsService.getRelativeTime(news.NGAYTAO_DD_MM_YYYY || news.NGAYBATDAU || '')}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderNewsCard = (news: NewsItem) => {
    const imageUrl = newsService.getImageUrl(news.DUONGDANANHHIENTHI);
    const imgKey = `card_${news.ID}`;
    const hasImage = !!imageUrl && !brokenImages[imgKey];
    const isFeatured = news.TIEUDIEM === 1;
    const isRecent = isRecentNews(news.NGAYTAO_DD_MM_YYYY || news.NGAYBATDAU);
    const isSaved = bookmarkedIds.has(news.ID);
    const snippet = newsService.stripHtmlAndDecode(news.MOTA || news.NOIDUNG);
    const dateLabel = newsService.getRelativeTime(news.NGAYTAO_DD_MM_YYYY || news.NGAYBATDAU || '');

    return (
      <TouchableOpacity
        key={news.ID}
        style={[
          styles.newsCard,
          { backgroundColor: colors.card, borderColor: colors.border },
          isFeatured && styles.newsCardFeatured,
        ]}
        onPress={() => openNewsDetail(news)}
        activeOpacity={0.78}
      >
        {/* Top badges + bookmark */}
        <View style={styles.cardTopRow}>
          <View style={styles.cardBadgesWrap}>
            <View style={[styles.deptBadge, isDark && { backgroundColor: colors.accentSoft }]}>
              <MaterialIcons name="apartment" size={12} color={colors.primary} />
              <Text style={[styles.deptBadgeText, { color: colors.primary }]} numberOfLines={1}>
                {news.DAOTAO_COCAUTOCHUC_TEN || 'Thông báo chung'}
              </Text>
            </View>

            {isFeatured && (
              <View style={[styles.featuredTag, isDark && { backgroundColor: colors.warningBg }]}>
                <MaterialIcons name="star" size={11} color={colors.warningText} />
                <Text style={[styles.featuredTagText, { color: colors.warningText }]}>Tiêu điểm</Text>
              </View>
            )}

            {isRecent && (
              <View style={[styles.newTag, isDark && { backgroundColor: colors.successBg }]}>
                <Text style={[styles.newTagText, isDark && { color: colors.successText }]}>Mới</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={() => handleBookmark(news)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.cardBookmarkBtn}
          >
            <MaterialIcons
              name={isSaved ? 'bookmark' : 'bookmark-border'}
              size={19}
              color={isSaved ? '#F59E0B' : colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* Title + snippet + optional thumbnail */}
        <View style={styles.cardBodyRow}>
          <View style={styles.cardTextCol}>
            <Text style={[styles.newsTitle, { color: colors.text }]} numberOfLines={2}>
              {news.TIEUDE}
            </Text>
            {!!snippet && (
              <Text style={[styles.newsSnippet, { color: colors.textMuted }]} numberOfLines={2}>
                {snippet}
              </Text>
            )}
          </View>

          {hasImage && (
            <Image
              source={{ uri: imageUrl! }}
              style={[styles.newsThumb, { backgroundColor: colors.cardSoft }]}
              resizeMode="cover"
              onError={() => markImageBroken(imgKey)}
            />
          )}
        </View>

        {/* Footer meta */}
        <View style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}>
          <View style={styles.cardFooterLeft}>
            <MaterialIcons name="schedule" size={13} color={colors.textMuted} />
            <Text style={[styles.footerTime, { color: colors.textMuted }]}>{dateLabel}</Text>
            {!!news.NGUOITAO_TENDAYDU && (
              <>
                <Text style={[styles.footerDot, { color: colors.border }]}>·</Text>
                <Text style={[styles.footerAuthor, { color: colors.textMuted }]} numberOfLines={1}>
                  {news.NGUOITAO_TENDAYDU}
                </Text>
              </>
            )}
          </View>
          <View style={styles.readMoreWrap}>
            <Text style={[styles.readMoreText, { color: colors.primary }]}>Chi tiết</Text>
            <MaterialIcons name="chevron-right" size={16} color={colors.primary} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderDetailModal = () => {
    if (!selectedNews) return null;

    const imageUrl = newsService.getImageUrl(selectedNews.DUONGDANANHHIENTHI);
    const imgKey = `detail_${selectedNews.ID}`;
    const hasImage = !!imageUrl && !brokenImages[imgKey];
    const isSaved = bookmarkedIds.has(selectedNews.ID);
    const readMins = estimateReadMinutes(detailPlainText);

    return (
      <Modal
        visible={showDetail}
        animationType="slide"
        transparent
        onRequestClose={closeDetail}
      >
        <KeyboardAvoidingView
          style={styles.detailOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity
            style={styles.detailBackdrop}
            activeOpacity={1}
            onPress={closeDetail}
          />

          <View
            style={[
              styles.detailSheet,
              {
                paddingBottom: Math.max(insets.bottom, 12),
                backgroundColor: colors.card,
              },
            ]}
          >
            {/* Drag Handle */}
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            </View>

            {/* Sheet Header */}
            <View style={[styles.detailHeader, { borderBottomColor: colors.border }]}>
              <View style={styles.detailHeaderLeft}>
                <View style={[styles.detailHeaderIcon, isDark && { backgroundColor: colors.accentSoft }]}>
                  <MaterialIcons name="article" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.detailHeaderTitle, { color: colors.text }]} numberOfLines={1}>
                  Chi tiết thông báo
                </Text>
              </View>

              <View style={styles.detailHeaderActions}>
                <TouchableOpacity
                  style={[
                    styles.bookmarkActionBtn,
                    isDark && { backgroundColor: colors.accentSoft },
                    isSaved && [styles.bookmarkActionBtnSaved, isDark && { backgroundColor: colors.warningBg }],
                  ]}
                  onPress={() => handleBookmark(selectedNews)}
                  disabled={savingBookmarkId === selectedNews.ID}
                  activeOpacity={0.8}
                >
                  {savingBookmarkId === selectedNews.ID ? (
                    <ActivityIndicator size="small" color={colors.warningText} />
                  ) : (
                    <>
                      <MaterialIcons
                        name={isSaved ? 'bookmark' : 'bookmark-border'}
                        size={16}
                        color={isSaved ? colors.warningText : colors.primary}
                      />
                      <Text
                        style={[
                          styles.bookmarkActionText,
                          { color: colors.primary },
                          isSaved && { color: colors.warningText },
                        ]}
                      >
                        {isSaved ? 'Đã lưu' : 'Lưu tin'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={closeDetail}
                  style={[styles.closeBtn, { backgroundColor: colors.cardSoft }]}
                >
                  <MaterialIcons name="close" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Article Body Scroll */}
            <ScrollView
              ref={detailScrollRef}
              style={styles.detailScroll}
              contentContainerStyle={styles.detailScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {hasImage && (
                <Image
                  source={{ uri: imageUrl! }}
                  style={[styles.detailCover, { backgroundColor: colors.cardSoft }]}
                  resizeMode="cover"
                  onError={() => markImageBroken(imgKey)}
                />
              )}

              <View style={styles.detailBody}>
                {/* Category + Featured pill */}
                <View style={styles.detailTopPills}>
                  {!!selectedNews.DAOTAO_COCAUTOCHUC_TEN && (
                    <View style={[styles.detailDeptPill, isDark && { backgroundColor: colors.accentSoft }]}>
                      <MaterialIcons name="apartment" size={13} color={colors.primary} />
                      <Text style={[styles.detailDeptPillText, { color: colors.primary }]}>
                        {selectedNews.DAOTAO_COCAUTOCHUC_TEN}
                      </Text>
                    </View>
                  )}
                  {selectedNews.TIEUDIEM === 1 && (
                    <View style={[styles.featuredTag, isDark && { backgroundColor: colors.warningBg }]}>
                      <MaterialIcons name="star" size={12} color={colors.warningText} />
                      <Text style={[styles.featuredTagText, { color: colors.warningText }]}>Tiêu điểm</Text>
                    </View>
                  )}
                </View>

                {/* Headline */}
                <Text style={[styles.detailTitle, { color: colors.text }]}>{selectedNews.TIEUDE}</Text>

                {/* Compact Meta Info Card */}
                <View
                  style={[
                    styles.detailMetaCard,
                    { backgroundColor: colors.cardSoft, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.detailMetaItem}>
                    <MaterialIcons name="person-outline" size={15} color={colors.textMuted} />
                    <Text style={[styles.detailMetaText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {selectedNews.NGUOITAO_TENDAYDU || 'Ban biên tập'}
                    </Text>
                  </View>
                  <View style={styles.detailMetaItem}>
                    <MaterialIcons name="event" size={15} color={colors.textMuted} />
                    <Text style={[styles.detailMetaText, { color: colors.textSecondary }]}>
                      {selectedNews.NGAYTAO_DD_MM_YYYY || selectedNews.NGAYBATDAU || '—'}
                    </Text>
                  </View>
                  {!!detailPlainText && (
                    <View style={styles.detailMetaItem}>
                      <MaterialIcons name="menu-book" size={15} color={colors.textMuted} />
                      <Text style={[styles.detailMetaText, { color: colors.textSecondary }]}>
                        ~{readMins} phút đọc
                      </Text>
                    </View>
                  )}
                </View>

                {/* Article Content */}
                <View style={[styles.articleContentBox, { backgroundColor: colors.card }]}>
                  {loadingContent && !detailPlainText ? (
                    <View style={styles.contentLoadingBox}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={[styles.contentLoadingText, { color: colors.textMuted }]}>
                        Đang tải nội dung chi tiết...
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.detailContentText, { color: colors.textSecondary }]} selectable>
                      {detailPlainText || 'Bản tin này không có nội dung văn bản.'}
                    </Text>
                  )}
                </View>

                {/* Embedded Links inside HTML */}
                {detailEmbeddedLinks.length > 0 && (
                  <View style={[styles.sectionBlock, { borderTopColor: colors.border }]}>
                    <View style={styles.sectionHeaderRow}>
                      <MaterialIcons name="link" size={18} color={colors.primary} />
                      <Text style={[styles.sectionBlockTitle, { color: colors.text }]}>
                        Liên kết trong bài ({detailEmbeddedLinks.length})
                      </Text>
                    </View>
                    {detailEmbeddedLinks.map((lnk, idx) => (
                      <TouchableOpacity
                        key={`${lnk.url}_${idx}`}
                        style={[
                          styles.linkCard,
                          isDark && { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
                        ]}
                        activeOpacity={0.75}
                        onPress={() =>
                          Linking.openURL(lnk.url).catch(() =>
                            Alert.alert('Lỗi', 'Không mở được đường dẫn này.'),
                          )
                        }
                      >
                        <View style={[styles.linkIconBox, { backgroundColor: colors.card }]}>
                          <MaterialIcons name="open-in-new" size={16} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.linkLabel, { color: colors.primary }]} numberOfLines={1}>
                            {lnk.label}
                          </Text>
                          <Text style={[styles.linkUrl, { color: colors.textMuted }]} numberOfLines={1}>
                            {lnk.url}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Attachments */}
                {newsFiles.length > 0 && (
                  <View style={[styles.sectionBlock, { borderTopColor: colors.border }]}>
                    <View style={styles.sectionHeaderRow}>
                      <MaterialIcons name="attach-file" size={18} color={colors.primary} />
                      <Text style={[styles.sectionBlockTitle, { color: colors.text }]}>
                        Tệp đính kèm ({newsFiles.length})
                      </Text>
                    </View>
                    {newsFiles.map((f) => {
                      const badge = getFileBadge(f.name);
                      return (
                        <TouchableOpacity
                          key={f.id || f.url}
                          style={[
                            styles.fileCard,
                            { backgroundColor: colors.cardSoft, borderColor: colors.border },
                          ]}
                          activeOpacity={0.78}
                          onPress={() =>
                            Linking.openURL(f.url).catch(() =>
                              Alert.alert('Lỗi', 'Không mở được tệp đính kèm.'),
                            )
                          }
                        >
                          <View style={[styles.fileIconBox, { backgroundColor: badge.bg }]}>
                            <MaterialIcons name={badge.icon} size={20} color={badge.color} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={2}>
                              {f.name}
                            </Text>
                            <Text style={[styles.fileSub, { color: colors.textMuted }]}>
                              {badge.ext} · Bấm để xem / tải về
                            </Text>
                          </View>
                          <MaterialIcons name="download" size={20} color={colors.primary} />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Related News */}
                {relatedNews.length > 0 && (
                  <View style={[styles.sectionBlock, { borderTopColor: colors.border }]}>
                    <View style={styles.sectionHeaderRow}>
                      <MaterialIcons name="dynamic-feed" size={18} color={colors.primary} />
                      <Text style={[styles.sectionBlockTitle, { color: colors.text }]}>Tin liên quan</Text>
                    </View>
                    <View
                      style={[
                        styles.relatedCard,
                        { backgroundColor: colors.cardSoft, borderColor: colors.border },
                      ]}
                    >
                      {relatedNews.map((rel, idx) => (
                        <TouchableOpacity
                          key={rel.ID}
                          style={[
                            styles.relatedRow,
                            idx < relatedNews.length - 1 && [
                              styles.relatedRowBorder,
                              { borderBottomColor: colors.border },
                            ],
                          ]}
                          activeOpacity={0.75}
                          onPress={() => openNewsDetail(rel)}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.relatedTitle, { color: colors.text }]} numberOfLines={2}>
                              {rel.TIEUDE}
                            </Text>
                            <Text style={[styles.relatedMeta, { color: colors.textMuted }]}>
                              {rel.DAOTAO_COCAUTOCHUC_TEN || 'Thông báo'} ·{' '}
                              {newsService.getRelativeTime(rel.NGAYTAO_DD_MM_YYYY || rel.NGAYBATDAU || '')}
                            </Text>
                          </View>
                          <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* Comments Section */}
                <View style={[styles.sectionBlock, { borderTopColor: colors.border }]}>
                  <View style={styles.sectionHeaderRow}>
                    <MaterialIcons name="forum" size={18} color={colors.primary} />
                    <Text style={[styles.sectionBlockTitle, { color: colors.text }]}>
                      Ý kiến & Bình luận ({comments.length})
                    </Text>
                  </View>

                  {/* Comment Input Composer */}
                  <View
                    style={[
                      styles.composerBox,
                      { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
                    ]}
                  >
                    <TextInput
                      style={[styles.composerInput, { color: colors.text }]}
                      placeholder="Viết ý kiến hoặc câu hỏi về thông báo này..."
                      placeholderTextColor={colors.placeholder}
                      value={commentText}
                      onChangeText={setCommentText}
                      multiline
                      maxLength={500}
                    />
                    <TouchableOpacity
                      style={[
                        styles.sendCommentBtn,
                        (!commentText.trim() || submittingComment) && [
                          styles.sendCommentBtnDisabled,
                          isDark && { backgroundColor: colors.border },
                        ],
                      ]}
                      onPress={handleSubmitComment}
                      disabled={!commentText.trim() || submittingComment}
                      activeOpacity={0.8}
                    >
                      {submittingComment ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <MaterialIcons name="send" size={17} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>
                  </View>

                  {loadingComments ? (
                    <View style={styles.commentsLoading}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={[styles.commentsLoadingText, { color: colors.textMuted }]}>
                        Đang tải bình luận...
                      </Text>
                    </View>
                  ) : comments.length === 0 ? (
                    <View
                      style={[
                        styles.noComments,
                        { backgroundColor: colors.cardSoft, borderColor: colors.border },
                      ]}
                    >
                      <MaterialIcons name="chat-bubble-outline" size={26} color={colors.textMuted} />
                      <Text style={[styles.noCommentsText, { color: colors.textMuted }]}>
                        Chưa có bình luận nào. Hãy là người đầu tiên nêu ý kiến!
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.commentsList}>
                      {comments.map((comment) => {
                        const author = comment.NGUOIDUNG_TENDAYDU || 'Người dùng';
                        return (
                          <View key={comment.ID} style={styles.commentItem}>
                            <View
                              style={[
                                styles.commentAvatar,
                                { backgroundColor: getAvatarColor(author) },
                              ]}
                            >
                              <Text style={styles.commentAvatarText}>{getInitials(author)}</Text>
                            </View>
                            <View
                              style={[
                                styles.commentBubble,
                                { backgroundColor: colors.cardSoft, borderColor: colors.border },
                              ]}
                            >
                              <View style={styles.commentTopLine}>
                                <Text style={[styles.commentAuthor, { color: colors.text }]} numberOfLines={1}>
                                  {author}
                                </Text>
                                <Text style={[styles.commentDate, { color: colors.textMuted }]}>
                                  {comment.NGAYTAO
                                    ? newsService.getRelativeTime(
                                        String(comment.NGAYTAO).substring(0, 8),
                                      )
                                    : ''}
                                </Text>
                              </View>
                              <Text style={[styles.commentContent, { color: colors.textSecondary }]}>
                                {newsService.stripHtmlAndDecode(comment.NOIDUNG)}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const headerSubtitle = isLoading
    ? 'Đang tải bảng tin...'
    : `${newsList.length} thông báo${featuredNews.length > 0 ? ` · ${featuredNews.length} tiêu điểm` : ''}`;

  const renderTopHeader = () => (
    <StudentHeader
      title="Tin tức & Thông báo"
      subtitle={headerSubtitle}
      rightIcon="refresh"
      onRightPress={handleRefresh}
      rightDisabled={isLoading || isRefreshing}
    >
      <View style={styles.headerSearchBox}>
        <MaterialIcons name="search" size={18} color="#DBEAFE" />
        <TextInput
          style={styles.headerSearchInput}
          placeholder="Tìm tiêu đề, đơn vị, nội dung..."
          value={searchKeyword}
          onChangeText={setSearchKeyword}
          placeholderTextColor="rgba(255,255,255,0.72)"
          returnKeyType="search"
        />
        {searchKeyword.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchKeyword('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <MaterialIcons name="close" size={18} color="#DBEAFE" />
          </TouchableOpacity>
        )}
      </View>
    </StudentHeader>
  );

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        {renderTopHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textMuted }]}>
            Đang tải tin tức mới nhất...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {renderTopHeader()}

      {/* Segmented Feed Tabs: Tất cả · Tiêu điểm · Đã lưu */}
      <View
        style={[
          styles.tabsWrap,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === 'all' && [
              styles.tabBtnActive,
              isDark && { backgroundColor: colors.accent },
            ],
          ]}
          onPress={() => setActiveTab('all')}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="article"
            size={15}
            color={activeTab === 'all' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textSecondary },
              activeTab === 'all' && styles.tabLabelActive,
            ]}
          >
            Tất cả
          </Text>
          <View
            style={[
              styles.tabCount,
              isDark && { backgroundColor: colors.cardSoft },
              activeTab === 'all' && styles.tabCountActive,
            ]}
          >
            <Text
              style={[
                styles.tabCountText,
                { color: colors.textSecondary },
                activeTab === 'all' && styles.tabCountTextActive,
              ]}
            >
              {newsList.length}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === 'featured' && [
              styles.tabBtnActive,
              isDark && { backgroundColor: colors.accent },
            ],
          ]}
          onPress={() => setActiveTab('featured')}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="star"
            size={15}
            color={activeTab === 'featured' ? '#FDE68A' : '#F59E0B'}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textSecondary },
              activeTab === 'featured' && styles.tabLabelActive,
            ]}
          >
            Tiêu điểm
          </Text>
          <View
            style={[
              styles.tabCount,
              isDark && { backgroundColor: colors.cardSoft },
              activeTab === 'featured' && styles.tabCountActive,
            ]}
          >
            <Text
              style={[
                styles.tabCountText,
                { color: colors.textSecondary },
                activeTab === 'featured' && styles.tabCountTextActive,
              ]}
            >
              {featuredNews.length}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === 'saved' && [
              styles.tabBtnActive,
              isDark && { backgroundColor: colors.accent },
            ],
          ]}
          onPress={() => setActiveTab('saved')}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="bookmark"
            size={15}
            color={activeTab === 'saved' ? '#FFFFFF' : colors.primary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textSecondary },
              activeTab === 'saved' && styles.tabLabelActive,
            ]}
          >
            Đã lưu
          </Text>
          <View
            style={[
              styles.tabCount,
              isDark && { backgroundColor: colors.cardSoft },
              activeTab === 'saved' && styles.tabCountActive,
            ]}
          >
            <Text
              style={[
                styles.tabCountText,
                { color: colors.textSecondary },
                activeTab === 'saved' && styles.tabCountTextActive,
              ]}
            >
              {bookmarkedNews.length}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Main Scrollable Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 32) }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.accent]}
          />
        }
      >
        {/* Department Filter Chips */}
        {categories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.catScroll}
            contentContainerStyle={styles.catContent}
          >
            <TouchableOpacity
              style={[
                styles.catChip,
                { backgroundColor: colors.card, borderColor: colors.border },
                selectedCategory === 'all' && [
                  styles.catChipActive,
                  isDark && { backgroundColor: colors.accentSoft, borderColor: colors.primary },
                ],
              ]}
              onPress={() => setSelectedCategory('all')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.catChipText,
                  { color: colors.textSecondary },
                  selectedCategory === 'all' && { color: colors.primary, fontWeight: '700' },
                ]}
              >
                Tất cả đơn vị ({sourceList.length})
              </Text>
            </TouchableOpacity>

            {categories.map((cat) => {
              const count = sourceList.filter(
                (item) => item.DAOTAO_COCAUTOCHUC_ID === cat.ID,
              ).length;
              const isSelected = selectedCategory === cat.ID;
              return (
                <TouchableOpacity
                  key={cat.ID}
                  style={[
                    styles.catChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    isSelected && [
                      styles.catChipActive,
                      isDark && { backgroundColor: colors.accentSoft, borderColor: colors.primary },
                    ],
                  ]}
                  onPress={() => setSelectedCategory(cat.ID)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      { color: colors.textSecondary },
                      isSelected && { color: colors.primary, fontWeight: '700' },
                    ]}
                  >
                    {cat.TEN} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Featured Spotlight Carousel */}
        {showHeroCarousel && heroItems.length > 0 && (
          <View style={styles.heroSection}>
            <View style={styles.sectionTitleRow}>
              <View style={styles.sectionAccentBar} />
              <Text style={[styles.sectionTitleText, { color: colors.text }]}>
                {featuredNews.length > 0 ? 'Tin tiêu điểm' : 'Thông báo nổi bật'}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.heroScrollContent}
              decelerationRate="fast"
              snapToInterval={294}
            >
              {heroItems.map((item, idx) => renderHeroCard(item, idx))}
            </ScrollView>
          </View>
        )}

        {/* Feed Section Heading */}
        <View style={styles.feedHeaderRow}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionAccentBar, { backgroundColor: colors.accent }]} />
            <Text style={[styles.sectionTitleText, { color: colors.text }]}>
              {activeTab === 'featured'
                ? 'Danh sách tin tiêu điểm'
                : activeTab === 'saved'
                ? 'Tin đã đánh dấu'
                : searchKeyword.trim() || selectedCategory !== 'all'
                ? 'Kết quả lọc'
                : 'Tất cả bản tin'}
            </Text>
          </View>
          <View style={[styles.resultPill, { backgroundColor: colors.cardSoft }]}>
            <Text style={[styles.resultPillText, { color: colors.textSecondary }]}>
              {filteredNews.length} tin
            </Text>
          </View>
        </View>

        {/* News List or Empty State */}
        {filteredNews.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.cardSoft }]}>
              <MaterialIcons
                name={
                  activeTab === 'saved'
                    ? 'bookmark-border'
                    : searchKeyword.trim()
                    ? 'search-off'
                    : 'newspaper'
                }
                size={34}
                color={colors.textMuted}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {activeTab === 'saved'
                ? 'Chưa có tin nào được lưu'
                : searchKeyword.trim()
                ? 'Không tìm thấy bản tin phù hợp'
                : 'Chưa có thông báo nào'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {activeTab === 'saved'
                ? 'Bấm biểu tượng đánh dấu ở góc bản tin để lưu lại những thông báo quan trọng.'
                : searchKeyword.trim() || selectedCategory !== 'all'
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc chọn đơn vị khác.'
                : 'Các thông báo mới từ nhà trường và khoa sẽ hiển thị tại đây.'}
            </Text>
            {(searchKeyword.trim() !== '' || selectedCategory !== 'all') && (
              <TouchableOpacity
                style={styles.resetFilterBtn}
                onPress={() => {
                  setSearchKeyword('');
                  setSelectedCategory('all');
                }}
              >
                <MaterialIcons name="refresh" size={16} color="#FFFFFF" />
                <Text style={styles.resetFilterText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.newsListContainer}>
            {filteredNews.map((news) => renderNewsCard(news))}
          </View>
        )}
      </ScrollView>

      {renderDetailModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  headerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
    padding: 0,
  },

  // Tabs bar
  tabsWrap: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  tabBtnActive: {
    backgroundColor: '#1E3A8A',
  },
  tabLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
  tabCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
  },
  tabCountActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  tabCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  tabCountTextActive: {
    color: '#FFFFFF',
  },

  scroll: {
    flex: 1,
  },

  // Category chips
  catScroll: {
    marginTop: 12,
  },
  catContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catChipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#2563EB',
  },
  catChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  catChipTextActive: {
    color: '#1E40AF',
    fontWeight: '700',
  },

  // Hero Spotlight Carousel
  heroSection: {
    marginTop: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  sectionAccentBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
    backgroundColor: '#F59E0B',
  },
  sectionTitleText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  heroScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 12,
  },
  heroCard: {
    width: 282,
    height: 174,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1E3A8A',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5,
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroWatermark: {
    position: 'absolute',
    right: -10,
    top: 12,
  },
  heroContent: {
    flex: 1,
    padding: 14,
    justifyContent: 'space-between',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroPillFeatured: {
    backgroundColor: '#FDE68A',
  },
  heroPillLatest: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  heroPillTextFeatured: {
    color: '#78350F',
  },
  heroBookmarkBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15,23,42,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 21,
    marginBottom: 8,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroMetaText: {
    fontSize: 12,
    color: '#E2E8F0',
    fontWeight: '600',
    flexShrink: 1,
  },
  heroDot: {
    color: '#94A3B8',
    fontSize: 12,
  },
  heroTimeText: {
    fontSize: 11.5,
    color: '#CBD5E1',
    fontWeight: '500',
  },

  // Feed header
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
    paddingRight: 16,
  },
  resultPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
  },
  resultPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },

  // Feed Cards
  newsListContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  newsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  newsCardFeatured: {
    borderColor: '#FCD34D',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  cardBadgesWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  deptBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: '72%',
  },
  deptBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1E40AF',
  },
  featuredTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  featuredTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  newTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  newTagText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803D',
  },
  cardBookmarkBtn: {
    padding: 2,
  },
  cardBodyRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  cardTextCol: {
    flex: 1,
  },
  newsTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  newsSnippet: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 19,
    marginTop: 5,
  },
  newsThumb: {
    width: 82,
    height: 82,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  cardFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  footerTime: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  footerDot: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  footerAuthor: {
    fontSize: 12,
    color: '#94A3B8',
    flexShrink: 1,
  },
  readMoreWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readMoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },

  // Loading & Empty
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  emptyCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  resetFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  resetFilterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Detail Reader Bottom Sheet
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'flex-end',
  },
  detailBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  detailSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '92%',
    maxHeight: '92%',
    overflow: 'hidden',
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  detailHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  detailHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailHeaderTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  detailHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bookmarkActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  bookmarkActionBtnSaved: {
    backgroundColor: '#FEF3C7',
  },
  bookmarkActionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E40AF',
  },
  bookmarkActionTextSaved: {
    color: '#B45309',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailScroll: {
    flex: 1,
  },
  detailScrollContent: {
    paddingBottom: 24,
  },
  detailCover: {
    width: '100%',
    height: 210,
    backgroundColor: '#E2E8F0',
  },
  detailBody: {
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  detailTopPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  detailDeptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  detailDeptPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 28,
    marginBottom: 14,
  },
  detailMetaCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  detailMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  detailMetaText: {
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '600',
  },
  articleContentBox: {
    backgroundColor: '#FFFFFF',
    paddingBottom: 6,
  },
  contentLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  contentLoadingText: {
    fontSize: 13.5,
    color: '#64748B',
  },
  detailContentText: {
    fontSize: 15.5,
    color: '#1E293B',
    lineHeight: 25,
  },

  // Sections inside reader
  sectionBlock: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionBlockTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },

  // Embedded links
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  linkIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
  },
  linkUrl: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },

  // Attachments
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  fileIconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  fileSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },

  // Related News
  relatedCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  relatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  relatedRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  relatedTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 19,
  },
  relatedMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 4,
  },

  // Comment Composer & List
  composerBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    marginBottom: 14,
  },
  composerInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    maxHeight: 90,
    paddingVertical: 6,
  },
  sendCommentBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#1E3A8A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCommentBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  commentsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  commentsLoadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  noComments: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  noCommentsText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  commentsList: {
    gap: 10,
  },
  commentItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  commentAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  commentBubble: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  commentTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  commentAuthor: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  commentDate: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  commentContent: {
    fontSize: 13.5,
    color: '#334155',
    lineHeight: 20,
  },
});

export default NewsScreen;
