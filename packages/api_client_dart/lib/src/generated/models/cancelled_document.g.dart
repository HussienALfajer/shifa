// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancelled_document.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelledDocument _$CancelledDocumentFromJson(Map<String, dynamic> json) =>
    CancelledDocument(
      document: DocumentHead.fromJson(json['document'] as Map<String, dynamic>),
      draftId: json['draftId'] as String?,
    );

Map<String, dynamic> _$CancelledDocumentToJson(CancelledDocument instance) =>
    <String, dynamic>{
      'document': instance.document,
      'draftId': instance.draftId,
    };
