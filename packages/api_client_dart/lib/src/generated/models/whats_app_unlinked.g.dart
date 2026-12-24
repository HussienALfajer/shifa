// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_unlinked.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppUnlinked _$WhatsAppUnlinkedFromJson(Map<String, dynamic> json) =>
    WhatsAppUnlinked(
      movedToTasks: (json['movedToTasks'] as num).toInt(),
      whatsapp: WhatsAppState.fromJson(
        json['whatsapp'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$WhatsAppUnlinkedToJson(WhatsAppUnlinked instance) =>
    <String, dynamic>{
      'movedToTasks': instance.movedToTasks,
      'whatsapp': instance.whatsapp,
    };
