// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Notice _$NoticeFromJson(Map<String, dynamic> json) => Notice(
  at: DateTime.parse(json['at'] as String),
  branchId: json['branchId'] as String?,
  count: (json['count'] as num).toInt(),
  handledBy: json['handledBy'] as String?,
  id: json['id'] as String,
  kind: $enumDecode(_$NoticeKindEnumMap, json['kind']),
  readAt: json['readAt'] == null
      ? null
      : DateTime.parse(json['readAt'] as String),
  subject: json['subject'] == null
      ? null
      : NoticeSubject.fromJson(json['subject'] as Map<String, dynamic>),
);

Map<String, dynamic> _$NoticeToJson(Notice instance) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'branchId': instance.branchId,
  'count': instance.count,
  'handledBy': instance.handledBy,
  'id': instance.id,
  'kind': instance.kind,
  'readAt': instance.readAt?.toIso8601String(),
  'subject': instance.subject,
};

const _$NoticeKindEnumMap = {
  NoticeKind.cancelRequest: 'cancel_request',
  NoticeKind.unclearReply: 'unclear_reply',
  NoticeKind.lateReply: 'late_reply',
  NoticeKind.tasksDue: 'tasks_due',
  NoticeKind.whatsappPaused: 'whatsapp_paused',
  NoticeKind.whatsappUnlinked: 'whatsapp_unlinked',
  NoticeKind.whatsappUnseen: 'whatsapp_unseen',
  NoticeKind.onlineBooking: 'online_booking',
  NoticeKind.bookingRequest: 'booking_request',
  NoticeKind.onlineMove: 'online_move',
  NoticeKind.onlineCancel: 'online_cancel',
  NoticeKind.verificationDecided: 'verification_decided',
  NoticeKind.licenceEnding: 'licence_ending',
};
