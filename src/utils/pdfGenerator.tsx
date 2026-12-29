import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from '@react-pdf/renderer';
import { Event, isRecurrentWorshipEvent, isMeetingEvent } from '../types/event';
import {
  findDraftConflicts,
  organizeRecurrentWorshipByLocation,
  organizeMeetingsByMonth,
  type RecurrentWorshipEntry,
} from './eventOrganizer';
import { formatDatePT, formatRecurrencePT, getMonthNamePT } from './dateUtils';
import { LOGO_BASE64 } from './logoBase64';
import {
  buildReviewData,
  worshipCellKey,
  type PdfVariant,
  type ReviewData,
} from './reviewNotes';

const styles = StyleSheet.create({
  // Compact values shared by both pages, so the twelve months fit on one page without a smaller font.
  page: {
    paddingHorizontal: 21,
    paddingVertical: 22,
    fontSize: 11,
    fontFamily: 'Helvetica',
    backgroundColor: '#ffffff',
  },
  header: {
    textAlign: 'center',
  },
  logo: {
    width: 42,
    height: 42,
    marginBottom: 4,
    alignSelf: 'center',
  },
  title: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 9,
    marginBottom: 1,
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: 'bold',
    marginTop: 6,
    marginBottom: 5,
    textAlign: 'center',
  },
  table: {
    display: 'flex',
    width: 'auto',
    borderTopWidth: 0.5,
    borderTopColor: '#000000',
    borderTopStyle: 'solid',
    borderBottomWidth: 0.5,
    borderBottomColor: '#000000',
    borderBottomStyle: 'solid',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#000000',
    borderBottomStyle: 'solid',
    borderTopWidth: 0.5,
    borderTopColor: '#000000',
    borderTopStyle: 'solid',
    borderRightWidth: 1,
    borderRightColor: '#000000',
    borderRightStyle: 'solid',
    minHeight: 9,
    margin: -0.5,
    padding: 0,
  },
  tableHeader: {
    backgroundColor: '#bfbfbf',
    fontWeight: 'bold',
    fontSize: 5.5,
    borderTopWidth: 1,
    borderTopColor: '#000000',
    borderTopStyle: 'solid',
  },
  tableCell: {
    borderLeftWidth: 1,
    borderLeftColor: '#000000',
    borderLeftStyle: 'solid',
    paddingVertical: 1.6,
    paddingHorizontal: 2,
    fontSize: 5.5,
    textAlign: 'center',
  },
  tableCellHighlighted: {
    backgroundColor: '#ffff00',
  },
  tableCellQuestion: {
    backgroundColor: '#ffd9a8',
  },
  reviewLabel: {
    color: '#c00000',
    fontFamily: 'Helvetica-Bold',
  },
  // Banner and legend sit in the page margins so the review version keeps the final layout.
  reviewBanner: {
    position: 'absolute',
    top: 3,
    left: 21,
    right: 21,
    borderWidth: 1,
    borderColor: '#c00000',
    borderStyle: 'solid',
    color: '#c00000',
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
    paddingVertical: 2,
  },
  reviewLegend: {
    position: 'absolute',
    bottom: 10,
    left: 21,
    right: 21,
    flexDirection: 'row',
    justifyContent: 'center',
    fontSize: 6.5,
  },
  reviewLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 6,
  },
  reviewSwatch: {
    width: 8,
    height: 8,
    marginRight: 3,
    borderWidth: 0.5,
    borderColor: '#000000',
    borderStyle: 'solid',
  },
  reviewSectionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    marginTop: 12,
    marginBottom: 6,
  },
  reviewGroupTitle: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    marginTop: 8,
    marginBottom: 4,
  },
  reviewItem: {
    flexDirection: 'row',
    marginBottom: 5,
  },
  reviewItemLabel: {
    width: 26,
    fontSize: 8,
    color: '#c00000',
    fontFamily: 'Helvetica-Bold',
  },
  reviewItemBody: {
    flex: 1,
    fontSize: 8,
    lineHeight: 1.35,
  },
  reviewItemEvent: {
    fontFamily: 'Helvetica-Bold',
    marginBottom: 1,
  },
  reviewItemMeta: {
    fontSize: 7,
    color: '#555555',
    marginTop: 1,
  },
  reviewEmpty: {
    fontSize: 8,
    color: '#555555',
  },
  tableCellDay: {
    width: '27pt',
  },
  tableCellMonth: {
    width: '139pt',
  },
  tableCellDep: {
    width: '18pt',
  },
  tableCellLocation: {
    width: '165.8pt',
  },
  tableCellEvent: {
    width: '119.2pt',
  },
  footer: {
    marginTop: 6,
    fontSize: 5,
    textAlign: 'center',
  },
});

interface PDFDocumentProps {
  events: Event[];
  year: number;
  churchName?: string;
  ministryName?: string;
  detectConflicts?: boolean;
  /** "review" highlights conflicts and pending questions and adds a review page; "final" is clean. */
  variant?: PdfVariant;
  /**
   * Calendar-wide questions (top-level "questions" in the JSON). Questions about one
   * event live on the event itself. Both show only in the review version.
   */
  generalQuestions?: string[];
}

interface PageHeaderProps {
  churchName: string;
  ministryName: string;
  year: number;
}

const PageHeader: React.FC<PageHeaderProps> = ({ churchName, ministryName, year }) => (
  <View style={styles.header}>
    <Image style={styles.logo} src={LOGO_BASE64} />
    <Text style={styles.title}>{churchName}</Text>
    <Text style={styles.subtitle}>- {ministryName} -</Text>
    <Text style={styles.subtitle}>Calendário de Cultos – {year} – Quixeramobim</Text>
  </View>
);

const ReviewBanner: React.FC = () => (
  <Text style={styles.reviewBanner} fixed>
    VERSÃO PARA REVISÃO – NÃO É A VERSÃO FINAL – NÃO DIVULGAR
  </Text>
);

const ReviewLegend: React.FC = () => (
  <View style={styles.reviewLegend} fixed>
    <View style={styles.reviewLegendItem}>
      <View style={[styles.reviewSwatch, styles.tableCellHighlighted]} />
      <Text>Conflito (C1, C2…)</Text>
    </View>
    <View style={styles.reviewLegendItem}>
      <View style={[styles.reviewSwatch, styles.tableCellQuestion]} />
      <Text>Pergunta pendente (P1, P2…)</Text>
    </View>
    <Text style={{ marginLeft: 6 }}>Cada marca está explicada nas últimas páginas.</Text>
  </View>
);

function withLabels(text: string, labels: string[] | undefined, show: boolean): React.ReactNode {
  if (!show || !labels || labels.length === 0) return text;
  // On its own line: the cells are narrow and a label split across lines is hard to read.
  return (
    <>
      {text}
      {'\n'}
      <Text style={styles.reviewLabel}>[{labels.join(', ')}]</Text>
    </>
  );
}

export const CalendarPDFDocument: React.FC<PDFDocumentProps> = ({
  events,
  year,
  churchName = 'Igreja Evangélica Assembleia de Deus no Brasil',
  ministryName = 'Ministério da Graça',
  detectConflicts = false,
  variant = 'final',
  generalQuestions = [],
}) => {
  const isReview = variant === 'review';
  const highlightConflicts = isReview || detectConflicts;
  const meetingConflictIds = new Set(
    highlightConflicts
      ? findDraftConflicts(events, year)
          .filter((conflict) => conflict.id.startsWith('meeting:'))
          .flatMap((conflict) => conflict.eventIds)
      : []
  );
  const review: ReviewData | null = isReview
    ? buildReviewData(events, year, generalQuestions)
    : null;
  const eventsById = new Map(events.map((event) => [event.id, event]));
  const footerText = isReview
    ? `Versão para revisão gerada em ${new Date().toLocaleDateString('pt-BR')}`
    : `Calendário gerado em ${new Date().toLocaleDateString('pt-BR')}`;
  const recurrentWorshipEvents = events.filter(isRecurrentWorshipEvent);
  const meetingEvents = events.filter(isMeetingEvent);

  const worshipServices = organizeRecurrentWorshipByLocation(recurrentWorshipEvents, year);
  const meetingsByMonth = organizeMeetingsByMonth(meetingEvents, year);

  const locations = Array.from(worshipServices.keys());

  const monthGroups = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [9, 10, 11],
  ];


  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {isReview && <ReviewBanner />}
        <PageHeader churchName={churchName} ministryName={ministryName} year={year} />
        {isReview && <ReviewLegend />}

        {locations.length > 0 && (
          <View>
            <Text style={styles.sectionTitle}>Cultos Recorrentes</Text>
            <View style={styles.table}>
              {Array.from({ length: Math.ceil(locations.length / 3) }).map((_, groupIndex) => {
                const groupLocations = locations.slice(groupIndex * 3, (groupIndex + 1) * 3);
                const paddedLocations: (string | null)[] = [...groupLocations];
                while (paddedLocations.length < 3) {
                  paddedLocations.push(null);
                }
                return (
                  <React.Fragment key={groupIndex}>
                    <View style={[styles.tableRow, styles.tableHeader]} wrap={false} minPresenceAhead={60}>
                      {paddedLocations.map((location, idx) => (
                        <View key={location || `empty-${idx}`} style={[styles.tableCell, { width: '184pt' }]}>
                          <Text style={{ fontWeight: 'bold' }}>{location || ''}</Text>
                        </View>
                      ))}
                    </View>
                    {(() => {
                      const locationPatternPairs: Array<{
                        location: string;
                        pattern: string;
                        entries: RecurrentWorshipEntry[];
                      }> = [];
                      
                      groupLocations.forEach((location) => {
                        const patternMap = worshipServices.get(location);
                        if (patternMap) {
                          patternMap.forEach((entries, pattern) => {
                            if (entries && entries.length > 0) {
                              locationPatternPairs.push({ location, pattern, entries });
                            }
                          });
                        }
                      });
                      
                      if (locationPatternPairs.length === 0) {
                        return null;
                      }
                      
                      const maxPatternsPerLocation = Math.max(
                        ...groupLocations.map((location) => {
                          const patternMap = worshipServices.get(location);
                          if (!patternMap) return 0;
                          let count = 0;
                          patternMap.forEach((entries) => {
                            if (entries && entries.length > 0) count++;
                          });
                          return count;
                        })
                      );
                      
                      const rows = [];
                      for (let patternIndex = 0; patternIndex < maxPatternsPerLocation; patternIndex++) {
                        const rowContent = paddedLocations.map((location) => {
                          if (!location) {
                            return { location: null, hasEvents: false, pattern: '', entries: [] as RecurrentWorshipEntry[] };
                          }
                          
                          const patternMap = worshipServices.get(location);
                          if (!patternMap) {
                            return { location, hasEvents: false, pattern: '', entries: [] as RecurrentWorshipEntry[] };
                          }
                          
                          const patternsWithEntries: Array<{ pattern: string; entries: RecurrentWorshipEntry[] }> = [];
                          patternMap.forEach((entries, pattern) => {
                            if (entries && entries.length > 0) {
                              patternsWithEntries.push({ pattern, entries });
                            }
                          });
                          
                          patternsWithEntries.sort((a, b) => a.pattern.localeCompare(b.pattern));
                          
                          if (patternIndex < patternsWithEntries.length) {
                            const { pattern, entries } = patternsWithEntries[patternIndex];
                            return { location, hasEvents: true, pattern, entries };
                          }
                          
                          return { location, hasEvents: false, pattern: '', entries: [] as RecurrentWorshipEntry[] };
                        });
                        
                        const hasAnyContent = rowContent.some(({ hasEvents }) => hasEvents);
                        if (hasAnyContent) {
                          rows.push(rowContent);
                        }
                      }
                      
                      return rows.map((rowContent, rowIndex) => (
                        <View key={rowIndex} style={styles.tableRow} wrap={false}>
                          {rowContent.map(({ location, hasEvents, pattern, entries }, idx) => {
                            const hasConflict = hasEvents && entries.length >= 2 && (() => {
                              const byTime = new Map<string, number>();
                              entries.forEach((e) => {
                                const t = e.time ?? '';
                                byTime.set(t, (byTime.get(t) ?? 0) + 1);
                              });
                              return Array.from(byTime.values()).some((n) => n >= 2);
                            })();
                            const shouldHighlight = highlightConflicts && hasConflict;
                            const eventNames = entries.map((e) => e.name).join(', ');
                            const cellKey = location && hasEvents ? worshipCellKey(location, pattern) : '';
                            const cellLabels = cellKey ? review?.labelsByWorshipCell.get(cellKey) : undefined;
                            const hasQuestion = Boolean(cellKey && review?.questionWorshipCells.has(cellKey));
                            const cellHighlight = shouldHighlight
                              ? [styles.tableCellHighlighted]
                              : hasQuestion
                                ? [styles.tableCellQuestion]
                                : [];
                            return (
                              <React.Fragment key={location || `empty-${idx}`}>
                                <View style={[
                                  styles.tableCell, 
                                  { width: '56pt' },
                                  ...cellHighlight
                                ]}>
                                  <Text>{hasEvents ? pattern : ''}</Text>
                                </View>
                                <View style={[
                                  styles.tableCell, 
                                  { width: '128pt' },
                                  ...cellHighlight
                                ]}>
                                  <Text>{hasEvents ? withLabels(eventNames, cellLabels, isReview) : ''}</Text>
                                </View>
                              </React.Fragment>
                            );
                          })}
                        </View>
                      ));
                    })()}
                  </React.Fragment>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <Text>{footerText}</Text>
        </View>
      </Page>

      {meetingsByMonth.size > 0 && (
        <Page size="A4" style={styles.page}>
          {isReview && <ReviewBanner />}
          <PageHeader churchName={churchName} ministryName={ministryName} year={year} />
          {isReview && <ReviewLegend />}

          <View>
            <Text style={styles.sectionTitle}>Calendário de Reuniões e Eventos – {year}</Text>
            <View style={styles.table}>
              {monthGroups.map((monthGroup, groupIndex) => {
                const daysInGroup = new Set<number>();
                monthGroup.forEach((month) => {
                  const monthEvents = meetingsByMonth.get(month);
                  if (monthEvents) {
                    monthEvents.forEach((event) => daysInGroup.add(event.day));
                  }
                });
                const sortedDays = Array.from(daysInGroup).sort((a, b) => a - b);

                if (sortedDays.length === 0) return null;

                return (
                  <React.Fragment key={groupIndex}>
                    <View style={[styles.tableRow, styles.tableHeader]} wrap={false} minPresenceAhead={60}>
                      {monthGroup.map((month) => (
                        <React.Fragment key={month}>
                          <View style={[styles.tableCell, styles.tableCellDay]}>
                            <Text style={{ fontWeight: 'bold' }}>DIA</Text>
                          </View>
                          <View style={[styles.tableCell, styles.tableCellMonth]}>
                            <Text style={{ fontWeight: 'bold' }}>{getMonthNamePT(month)}</Text>
                          </View>
                          <View style={[styles.tableCell, styles.tableCellDep]}>
                            <Text style={{ fontWeight: 'bold' }}>DEP</Text>
                          </View>
                        </React.Fragment>
                      ))}
                    </View>
                    {(() => {
                      const monthEventsList = monthGroup.map((month) => {
                        const events = meetingsByMonth.get(month) || [];
                        return [...events].sort((a, b) => a.day - b.day);
                      });
                      
                      const maxEventsPerMonth = Math.max(
                        ...monthEventsList.map((events) => events.length),
                        0
                      );
                      
                      const rows = [];
                      for (let eventIndex = 0; eventIndex < maxEventsPerMonth; eventIndex++) {
                        const rowContent = monthGroup.map((month, monthIndex) => {
                          const events = monthEventsList[monthIndex];
                          const event = events[eventIndex];
                          
                          if (event) {
                            const shouldHighlight = meetingConflictIds.has(event.id);
                            const hasQuestion = Boolean(review?.questionEventIds.has(event.id));
                            
                            return {
                              month,
                              id: event.id,
                              hasEvent: true,
                              hasQuestion,
                              day: event.day,
                              endDay: event.endDay,
                              name: event.name,
                              location: event.location,
                              department: event.department || '-',
                              shouldHighlight,
                            };
                          }
                          
                          return {
                            month,
                            id: '',
                            hasEvent: false,
                            hasQuestion: false,
                            day: '',
                            endDay: undefined,
                            name: '',
                            location: undefined,
                            department: '',
                            shouldHighlight: false,
                          };
                        });
                        
                        const hasAnyEvent = rowContent.some(({ hasEvent }) => hasEvent);
                        if (hasAnyEvent) {
                          rows.push(rowContent);
                        }
                      }
                      
                      return rows.map((rowContent, rowIndex) => (
                        <View key={rowIndex} style={styles.tableRow} wrap={false}>
                          {rowContent.map(({ month, id, hasEvent, hasQuestion, day, endDay, name, location, department, shouldHighlight }) => {
                            const dayDisplay = hasEvent 
                              ? (endDay ? `${day} A ${endDay}` : day.toString())
                              : '';
                            const nameText = hasEvent 
                              ? (location ? `${name} (${location})` : name)
                              : '';
                            const nameDisplay = withLabels(nameText, review?.labelsByEvent.get(id), isReview);
                            const cellHighlight = shouldHighlight
                              ? [styles.tableCellHighlighted]
                              : hasQuestion
                                ? [styles.tableCellQuestion]
                                : [];
                            return (
                              <React.Fragment key={month}>
                                <View style={[
                                  styles.tableCell,
                                  styles.tableCellDay,
                                  ...cellHighlight
                                ]}>
                                  <Text>{dayDisplay}</Text>
                                </View>
                                <View style={[
                                  styles.tableCell,
                                  styles.tableCellMonth,
                                  ...cellHighlight
                                ]}>
                                  <Text>{nameDisplay}</Text>
                                </View>
                                <View style={[
                                  styles.tableCell,
                                  styles.tableCellDep,
                                  ...cellHighlight
                                ]}>
                                  <Text>{hasEvent ? department : ''}</Text>
                                </View>
                              </React.Fragment>
                            );
                          })}
                        </View>
                      ));
                    })()}
                  </React.Fragment>
                );
              })}
            </View>
          </View>

          <View style={styles.footer}>
            <Text>{footerText}</Text>
          </View>
        </Page>
      )}

      {review && (
        <ReviewPage review={review} eventsById={eventsById} year={year} footerText={footerText} />
      )}
    </Document>
  );
};

function describeEvent(event: Event | undefined): string {
  if (!event) return '';
  if (isMeetingEvent(event)) {
    const start = formatDatePT(event.startDate).slice(0, 5);
    const end = event.endDate ? formatDatePT(event.endDate).slice(0, 5) : start;
    const days = end !== start ? `${start} a ${end}` : start;
    const place = event.location ? ` (${event.location})` : '';
    const hour = event.hour ? ` às ${event.hour}` : '';
    return `${days} – ${event.name}${place}${hour}`;
  }
  const time = event.time ? ` às ${event.time}` : '';
  return `Culto fixo – ${event.name} (${event.location}) – ${formatRecurrencePT(event)}${time}`;
}

interface ReviewPageProps {
  review: ReviewData;
  eventsById: Map<string, Event>;
  year: number;
  footerText: string;
}

const ReviewPage: React.FC<ReviewPageProps> = ({ review, eventsById, year, footerText }) => {
  const linked = review.questions.filter((question) => question.eventIds.length > 0);
  const general = review.questions.filter((question) => question.eventIds.length === 0);

  return (
    <Page size="A4" style={styles.page}>
      <ReviewBanner />
      <Text style={[styles.title, { fontFamily: 'Helvetica-Bold' }]}>Revisão do calendário {year}</Text>

      <Text style={styles.reviewSectionTitle}>Conflitos ({review.conflicts.length})</Text>
      {review.conflicts.length === 0 ? (
        <Text style={styles.reviewEmpty}>Nenhum conflito encontrado.</Text>
      ) : (
        review.conflicts.map((conflict) => (
          <View key={conflict.label} style={styles.reviewItem} wrap={false}>
            <Text style={styles.reviewItemLabel}>{conflict.label}</Text>
            <View style={styles.reviewItemBody}>
              <Text>{conflict.summary}</Text>
              <Text style={styles.reviewItemMeta}>
                {conflict.worshipCell
                  ? 'Cultos fixos no mesmo local, dia e horário: '
                  : 'Mesmo local, dia e horário: '}
                {conflict.eventNames.join(' • ')}
              </Text>
            </View>
          </View>
        ))
      )}

      <Text style={styles.reviewSectionTitle} minPresenceAhead={40}>
        Perguntas pendentes ({review.questions.length})
      </Text>
      {review.questions.length === 0 ? (
        <Text style={styles.reviewEmpty}>Nenhuma pergunta pendente no calendário.</Text>
      ) : (
        <>
          {linked.length > 0 && (
            <Text style={styles.reviewGroupTitle} minPresenceAhead={30}>
              Perguntas sobre eventos do calendário (marcadas em laranja com o mesmo número)
            </Text>
          )}
          {linked.map((question) => (
            <View key={question.label} style={styles.reviewItem} wrap={false}>
              <Text style={styles.reviewItemLabel}>{question.label}</Text>
              <View style={styles.reviewItemBody}>
                {question.eventIds.map((id) => (
                  <Text key={id} style={styles.reviewItemEvent}>
                    {describeEvent(eventsById.get(id))}
                  </Text>
                ))}
                <Text>{question.text}</Text>
              </View>
            </View>
          ))}
          {general.length > 0 && (
            <Text style={styles.reviewGroupTitle} minPresenceAhead={30}>
              Perguntas sobre o que ainda não está no calendário
            </Text>
          )}
          {general.map((question) => (
            <View key={question.label} style={styles.reviewItem} wrap={false}>
              <Text style={styles.reviewItemLabel}>{question.label}</Text>
              <View style={styles.reviewItemBody}>
                <Text>{question.text}</Text>
              </View>
            </View>
          ))}
        </>
      )}

      <View style={styles.footer} fixed>
        <Text>{footerText}</Text>
      </View>
    </Page>
  );
};
