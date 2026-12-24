// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_next_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicNextItem _$PublicNextItemFromJson(Map<String, dynamic> json) =>
    PublicNextItem(
      branchSlug: json['branchSlug'] as String,
      next: NextFree.fromJson(json['next'] as Map<String, dynamic>),
      slug: json['slug'] as String,
    );

Map<String, dynamic> _$PublicNextItemToJson(PublicNextItem instance) =>
    <String, dynamic>{
      'branchSlug': instance.branchSlug,
      'next': instance.next,
      'slug': instance.slug,
    };
